# Deploy de produção

O deploy roda no GitHub Actions a cada push em `main` e também pode ser disparado
manualmente em **Actions → ci → Run workflow**. O job só começa depois de
`verify` e `gabarito` passarem.

## Arquitetura

```text
GitHub Actions
  ├─ testa o servidor, o web e o gabarito independente
  ├─ constrói as imagens server/web
  └─ publica em ghcr.io/<owner>/minudencia-server e minudencia-web
        │
        ▼
VPS compartilhada
  ├─ docker compose -f docker-compose.yml -f docker-compose.vps.yml
  ├─ db + server + web + db-backup
  └─ Traefik que já existe na VPS (em-volta-da-fogueira_edfnetwork)
        │
        ▼
Cloudflare (TLS público) → https://minudencia.emvoltadafogueira.xyz
```

O projeto **não sobe um segundo Traefik** e **não publica 80/443**. O Traefik
existente lê os labels do serviço `web` e encaminha para a porta 80 interna do
container. A Cloudflare termina o TLS público; o origin usa o certificado
default do Traefik. Por isso o router novo não declara `certresolver`.

## Configuração no GitHub

### Secrets

Em **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Conteúdo |
|---|---|
| `VPS_SSH_KEY` | chave privada SSH (ED25519, conteúdo completo) |
| `DB_PASSWORD` | senha do Postgres; prefira `openssl rand -hex 32` |
| `JWT_SECRET` | `openssl rand -base64 48` (mínimo 32 caracteres) |
| `GHCR_TOKEN` | opcional; só para `docker compose pull` manual na VPS |

O workflow também aceita a chave em `SSH_PRIVATE_KEY`, `PRIVATE_KEY` ou
`SSH_KEY`. A pública correspondente precisa estar em
`~/.ssh/authorized_keys` do usuário configurado em `VPS_USER`.

### Variables

Em **Settings → Secrets and variables → Actions → Variables**:

| Variable | Obrigatória | Default no workflow |
|---|---|---|
| `VPS_HOST` | sim | — |
| `VPS_USER` | não | `root` |
| `VPS_PORT` | não | `22` |
| `VPS_APP_DIR` | não | `/opt/minudencia` |
| `APP_HOST` | não | `minudencia.emvoltadafogueira.xyz` |
| `FRONTEND_URL` | não | `https://minudencia.emvoltadafogueira.xyz` |
| `API_PUBLIC_URL` | não | `https://minudencia.emvoltadafogueira.xyz` |
| `DB_USER` | não | `minudencia` |
| `DB_NAME` | não | `minudencia` |
| `DEMO_MODE` | não | `true` |
| `ACCESS_TOKEN_TTL` | não | `7d` |
| `LOG_LEVEL` | não | `info` |
| `SERVER_PORT` | não | `3000` |
| `COOKIE_DOMAIN` | não | vazio (cookie host-only) |
| `TRAEFIK_NETWORK` | não | `em-volta-da-fogueira_edfnetwork` |

Para este VPS, o mínimo é:

```text
VPS_HOST=ssh.emvoltadafogueira.xyz
```

e os secrets `VPS_SSH_KEY`, `DB_PASSWORD` e `JWT_SECRET`. O restante tem
default. Se você mudar `APP_HOST`, ajuste `FRONTEND_URL` e `API_PUBLIC_URL` para
o mesmo host. `APP_HOST` é só o hostname, sem `https://`.

## GHCR

O job usa o `GITHUB_TOKEN` embutido para publicar as imagens e também para
autenticar o `docker compose pull` na VPS durante o deploy. Não é preciso criar
um PAT para o fluxo automático, mesmo que os pacotes continuem privados.

Se você quiser rodar `docker compose pull` manualmente na VPS, fora do GitHub
Actions, crie um PAT clássico com `read:packages` e salve como `GHCR_TOKEN`.
O workflow usa esse token quando ele existe e remove o login no final do deploy.

## Cloudflare

Crie o registro:

```text
Tipo: A
Nome: minudencia
Conteúdo: 195.26.249.32
Proxy: Proxied (nuvem laranja)
```

O subdomínio é coberto pelo Universal SSL. Mantenha o modo SSL/TLS em **Full**.
Não use **Full (strict)** enquanto o Traefik não tiver um certificado de origem
válido para o host; o router usa o certificado default.

## Primeiro deploy

1. Configure os secrets e a variable `VPS_HOST`.
2. Adicione o registro DNS na Cloudflare.
3. Rode o workflow em **Actions → ci → Run workflow** na branch `main`.
4. Acompanhe os passos `Build and push server`, `Build and push web` e
   `Deploy on VPS`.
5. Valide:

```bash
curl -I https://minudencia.emvoltadafogueira.xyz
curl -fsS https://minudencia.emvoltadafogueira.xyz/api/demo/profiles
```

O segundo comando deve devolver a lista dos seis perfis.

Defina `DB_PASSWORD` antes do primeiro boot. O volume do Postgres não aplica uma
troca posterior do `.env` na senha do usuário; se precisar trocar depois, rode
`ALTER USER` dentro do banco.

## O que o job faz na VPS

1. Cria `/opt/minudencia` e copia `docker-compose.yml` e
   `docker-compose.vps.yml`.
2. Grava `/opt/minudencia/.env` com os valores do GitHub, em modo `600`.
3. Faz login no GHCR, se `GHCR_TOKEN` existir.
4. Executa `docker compose pull` das imagens.
5. Executa `docker compose up -d --no-build --wait`.
6. Roda `prisma migrate deploy` e `npm run db:seed` dentro do container `server`.
7. Confere `http://localhost/api/demo/profiles` por dentro do container `web`.

O seed é determinístico e roda a cada deploy; ele recria os 144 meses da demo.
O `.env` fica na VPS, fora do Git, com permissão apenas para root.

## Diagnóstico

### 404 do Traefik

Confira se o container `web` está na rede e se os labels foram lidos:

```bash
docker inspect minudencia-web-1 --format '{{json .NetworkSettings.Networks}}'
docker inspect minudencia-web-1 --format '{{json .Config.Labels}}'
docker logs edftraefik --tail 50
```

O label `traefik.docker.network` precisa apontar para
`em-volta-da-fogueira_edfnetwork`.

### 502 Bad Gateway

O Traefik encontrou o `web`, mas o `server` não respondeu:

```bash
docker compose -f docker-compose.yml -f docker-compose.vps.yml --env-file .env logs server --tail 100
docker compose -f docker-compose.yml -f docker-compose.vps.yml --env-file .env ps
```

### Certificado

Se a Cloudflare estiver em **Full (strict)**, o handshake com o certificado
default do Traefik falha. Volte para **Full** ou instale um Cloudflare Origin
Certificate no Traefik.

### Memória

A VPS é compartilhada e não tem swap. O `docker-compose.vps.yml` limita
`db` (320 MB), `server` (512 MB), `web` (64 MB) e `db-backup` (64 MB), e o Node
roda com heap máximo de 384 MB. As imagens são construídas no GitHub Actions,
nunca na VPS. Se o seed ou um PDF derrubar um container, veja `docker stats` e
`dmesg`; não rode `docker compose build` na VPS.

### Rate limit

Com a Cloudflare na frente, o Traefik vê o IP da borda para todos os visitantes.
Os limites de 60 entradas e 80 perguntas por 15 minutos passam a ser
compartilhados. Para o volume da demo isso é aceitável; para separar por IP,
configure `forwardedHeaders.trustedIPs` com os ranges da Cloudflare no entrypoint
`websecure` do Traefik existente (é configuração estática e exige restart do
Traefik).

## Segurança

- A chave privada fica apenas no secret do GitHub. A chave pública correspondente
  precisa estar em `~/.ssh/authorized_keys` do usuário `VPS_USER`.
- Prefira uma chave ED25519 dedicada ao deploy, sem passphrase; se usar
  passphrase, configure `VPS_SSH_PASSPHRASE` e adicione o input `passphrase` nos
  passos SSH/SCP.
- Rotacione a chave se ela for exposta ou ao fim do hackathon.
- O `.env` de produção nunca é commitado; o `.gitignore` já cobre `.env`.
- O workflow não imprime secrets; o GitHub Actions mascara os valores.
