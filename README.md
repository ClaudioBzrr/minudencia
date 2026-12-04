# Minudência

**O extrato que se explica.**

**Hacklab Glina 2026 · Desafio 3 — Extrato que qualquer um entende.**

[![CI](https://github.com/ClaudioBzrr/minudencia/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ClaudioBzrr/minudencia/actions/workflows/ci.yml)

**Português** · [English](README.en.md)

> O extrato está matematicamente correto. E ainda assim o investidor não sabe se ganhou ou perdeu.
> Minudência responde às três perguntas que importam — **quanto tenho, o que mudou e por quê** — em 30 segundos, com cada número ligado à linha do extrato que o originou.

![Landing](docs/screenshots/landing.png)

## Vídeo de pitch

[Assistir ao pitch (3:00)](docs/video/minudencia-pitch.mp4) · [roteiro, legendas e notas](docs/video/pitch.md)

O pitch completo segue a estrutura do Hacklab — gancho, problema, solução com demo, impacto e encerramento — em linguagem de launch film: tipografia cinética, cards animados, produto em movimento, Lina em cena e transições diferentes entre os blocos.

Também disponíveis: [teaser de lançamento (1:30)](docs/video/minudencia-launch.mp4) · [demo estendida (1:56)](docs/video/minudencia-demo.mp4) · [notas da demo](docs/video/README.md).

## A demo

- **Investidor:** [https://minudencia.emvoltadafogueira.xyz](https://minudencia.emvoltadafogueira.xyz) → *Ver o extrato da Marina*
- **Assessor:** *Sou assessor* (Ana, Aurora) ou *Bruno* (Meridiano)
- **Gestor:** *Sou gestor* (Carla, as duas agências)
- **Sem login, sem instalação, sem cadastro.** Todos os dados são fictícios e o ambiente é read-only.
- **Perfis:** `marina`, `rafael`, `lucia`, `ana`, `bruno`, `carla`.
- **Idioma:** use o seletor **PT / EN** no cabeçalho. Português é o padrão; a escolha fica salva no navegador e vale para a UI, o assistente, o PDF e as fórmulas da auditoria.
- **Assistente:** botão flutuante da Lina no canto. No desktop, o chat abre sozinho no primeiro acesso ao extrato do investidor, uma vez por sessão; no mobile, fica só o botão.

### Roteiro de 2 minutos

1. Entre como **Marina** e leia a primeira dobra: patrimônio em reais e dólares, variação, resultado e o que foi aporte.
2. Troque o mês para **setembro/2026** e veja um mês negativo explicado sem esconder a perda.
3. Clique em **“ver linhas de fundo no extrato”** e confira o destaque nas linhas que formam o número.
4. Pergunte **“Quanto paguei de taxa este ano?”** e abra a citação da linha de origem.
5. Troque para **Ana** e pergunte **“Quais clientes tiveram mês negativo em setembro?”**.
6. Troque para **Carla** e pergunte **“Qual agência captou mais em setembro?”**.
7. Abra **Auditoria** e veja 144/144 meses reconciliados, as fórmulas e os checksums.

## O que está implementado

| Superfície | O que faz |
|---|---|
| **Resumo de 30 segundos** | Patrimônio em BRL/USD, variação do mês, resultado do investimento separado dos aportes e narrativa em português simples. |
| **Atribuição** | Separa efeito do fundo, do dólar, das taxas e o efeito combinado (cota × câmbio). A soma fecha exatamente o resultado. |
| **Rastreabilidade** | Cada componente e cada resposta do assistente aponta para a linha do extrato (`linha 4`, `linha 5`…), com destaque visual. O modo **“Quebre o extrato”** apaga ou duplica uma linha só na tela e mostra a recusa do cálculo. |
| **Mês negativo** | Explica perdas com transparência: fundo, dólar, taxas e o efeito do aporte no saldo. |
| **Pergunte ao extrato** | Assistente em linguagem natural que responde com citação, não dá recomendação e se recusa quando os dados não bastam. |
| **Lina** | Mascote oficial do Hacklab usada como guia do assistente, com poses de boas-vindas, explicação, pensamento e alerta. |
| **Assessor** | Carteira consolidada, clientes com mês negativo, taxa fora do padrão, ranking de captação e escopo por assessor. |
| **Gestor** | Consolidação das duas agências, ranking por agência e por assessor. |
| **Auditoria** | Identidade contábil, **segunda conta por caixa e posição**, fórmulas, checksum por carteira e relatório de reconciliação de todos os meses. |
| **PDF** | Extrato explicado de uma página, gerado com as mesmas linhas citáveis da tela. |
| **Bilíngue** | Português e inglês na UI, no assistente, no PDF e nas fórmulas da auditoria. |

![Dashboard do investidor](docs/screenshots/investor.png)
![Carteira do assessor](docs/screenshots/advisor.png)
![Assistente do extrato](docs/screenshots/assistant.png)
![Quebre o extrato: a linha ausente interrompe o cálculo](docs/screenshots/proof.png)

## Arquitetura

```
web/     React 19 + Vite + TypeScript
server/  Express 5 + TypeScript + Prisma 7 + PostgreSQL 16
docker/  Compose + Nginx + Postgres
```

- **Frontend:** React Router, CSS com tokens, SVG próprio para o waterfall e o histórico, layout mobile-first.
- **Backend:** camadas `Route → Controller → Service → Repository`, validação com Zod, DI por construtor.
- **Banco:** Prisma com `Decimal` (nunca `float` para dinheiro), migrações versionadas e seed determinístico.
- **PDF:** `pdf-lib`, gerado no servidor a partir das mesmas linhas do banco.
- **Sessão de demo:** allowlist de seis perfis, cookie HttpOnly, `DEMO_MODE`, rotas read-only e RBAC no repositório.
- **CI:** typecheck, Jest, build e smoke de navegador com Playwright.

### Estrutura do domínio

```
server/src/domain/attribution/   motor puro (sem DB, sem relógio)
server/src/domain/demo/          perfis e gerador determinístico dos 12 meses
server/src/domain/statement/     PDF
server/src/services/             dashboard, extrato, assistente, assessor, auditoria
server/src/repositories/         leitura scoped por organização/assessor/investidor
```

## O motor de atribuição

Cada lote de cotas tem unidades, NAV em USD e câmbio BRL/USD na entrada. A variação em BRL entre a entrada e a saída (ou o fim do mês) é dividida em:

```text
efeito do fundo   = unidades × câmbio de entrada × (NAV saída − NAV entrada)
efeito do dólar   = unidades × NAV de entrada × (câmbio saída − câmbio entrada)
interação         = unidades × (NAV saída − NAV entrada) × (câmbio saída − câmbio entrada)
```

A soma dos três é exatamente a variação do lote. A identidade do mês é:

```text
fechamento = abertura
           + aportes
           − resgates
           − taxas
           + efeito do fundo
           + efeito do dólar
           + interação
```

Convenções documentadas:

- **FIFO por lote** para resgates e taxas debitadas em cotas.
- Lote anterior ao mês entra pelo fechamento do mês anterior; lote comprado no mês entra pela data da compra; lote resgatado sai pela data do resgate; o restante é marcado no fechamento.
- **Resultado ≠ variação do patrimônio.** Aporte e resgate são fluxos; o resultado é `fundo + dólar + interação − taxas`.
- **Retorno** usa Modified Dietz (fluxos ponderados pelo tempo).
- **Arredondamento:** 6 casas para unidades/NAV/câmbio, 2 para BRL/USD; o resíduo de centavos é explícito na linha “efeito combinado”.
- O frontend **não calcula dinheiro**: a API devolve strings decimais e o cliente apenas formata.

Exemplo didático: R$ 10.000, NAV +2%, dólar −3% → fundo +R$ 200, dólar −R$ 300, interação −R$ 6, resultado **−R$ 106**.

## Dados fictícios

- **12 meses** (jan–dez/2026) de uma série diária fictícia de NAV e USD/BRL.
- **3 perfis detalhados:** Marina (aportes mensais, resgate no meio do ano), Rafael (aporte alto, resgate parcial) e Lúcia (resgates mensais).
- **9 clientes sintéticos** para a carteira do assessor: 12 clientes em 2 agências e 2 assessores.
- **144 extratos** (12 meses × 12 carteiras) e **144 resumos reconciliados**.
- O seed é determinístico: o mesmo input produz o mesmo checksum. Tudo é fictício; não há CPF, e-mail real ou cotação real.

## Dados de apoio

- [`docs/data/movimentos.csv`](docs/data/movimentos.csv) — 525 movimentações e posições de abertura/fechamento, com linha citável e `linha_id`.
- [`docs/data/gabarito-mensal.csv`](docs/data/gabarito-mensal.csv) — 144 meses com a identidade contábil, checksum, diferença e a segunda conta por caixa/posição.
- [`docs/data/gabarito-independente.csv`](docs/data/gabarito-independente.csv) — o mesmo recorte recalculado em Python com `Fraction` e FIFO, sem importar o motor TypeScript.
- [`docs/data/gabarito.xlsx`](docs/data/gabarito.xlsx) — planilha com fórmulas de movimentos, lotes, gabarito e conferência.
- [`docs/data/dicionario-colunas.csv`](docs/data/dicionario-colunas.csv) — dicionário das planilhas.
- Reproduza com `cd server && npm run db:export`, depois `python3 scripts/gabarito_independente.py`, `node scripts/verify-gabarito.mjs` e `python3 scripts/build-gabarito-xlsx.py`. O CI roda o motor independente, o comparador e gera a planilha.

## Como rodar

Pré-requisitos: Docker Desktop + Compose.

```bash
cp .env.example .env
# edite JWT_SECRET (>= 32 caracteres) e DB_PASSWORD
docker compose up --build
# em outro terminal, depois do Postgres e das migrações:
docker compose exec server npm run db:seed
```

- Web: `http://localhost:5173`
- API: `http://localhost:3000/health`
- Postgres: `localhost:5432`

Produção:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env up -d --build
docker compose exec server npm run db:seed
```

Para a VPS compartilhada com o Traefik existente e a Cloudflare, use o fluxo do
GitHub Actions em [`docs/deploy.md`](docs/deploy.md). Ele publica o
`docker-compose.vps.yml`, que não sobe um segundo Traefik.

### Testes

```bash
# servidor: 106 testes (motor, serviços, auth, RBAC)
docker compose exec server npm test

# frontend: typecheck + build
docker compose exec web npm run lint
docker compose exec web npm run build

# smoke real de navegador (Chrome instalado)
cd web && node scripts/smoke.mjs

# acessibilidade: axe-core em landing, investidor, extrato, auditoria, assessor e gestor
cd web && node scripts/a11y.mjs

# fluxo bilíngue: landing EN → investidor → assistente → PDF → auditoria → mobile 390 px
cd web && node scripts/i18n.mjs

# regerar as capturas de docs/screenshots e a imagem de compartilhamento
cd web && node scripts/capture-docs.mjs
```

O smoke cobre: landing → investidor → pergunta negativa → citação → extrato → auditoria → troca para assessor → troca para gestor. O script mobile verifica overflow horizontal em 390 px. O `a11y.mjs` exige zero violações sérias/críticas no axe, testa o skip link, o foco visível, `prefers-reduced-motion` e o overflow mobile.

## Limitações e honestidade

- Dados 100% fictícios; não há integração com câmbio, custódia, blockchain ou produção da Glina.
- Não calcula IR, IOF real, come-cotas ou obrigações fiscais; o foco é a **leitura do extrato**.
- O assistente cobre o extrato e a carteira; não prevê mercado, não recomenda ativos e não responde fora do escopo.
- O PDF é uma visualização explicada, não um documento oficial.
- A demo é read-only; não há cadastro, upload ou escrita de dados de negócio.

## Uso de inteligência artificial

Esta versão **não usa IA generativa no produto**. O assistente é um roteador determinístico de intenções sobre ferramentas de consulta ao ledger; a redação usa templates com os números calculados pelo motor. Isso garante que a resposta não invente valores e que cada afirmação tenha citação.

A arquitetura prevê um adaptador de LLM opcional para paráfrase, mas ele não é necessário para a demo e não foi habilitado. Nenhum dado fictício é enviado a terceiros.

## Licenças

Código sob MIT. Licenças de dependências e componentes de terceiros em [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

---

**Protótipo independente.** Não afiliado à Glina. Não é recomendação de investimento, oferta de valores mobiliários ou produto financeiro.
