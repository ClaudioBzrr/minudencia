# AGENTS.md — Minudência

Guia de desenvolvimento deste repositório. Leia antes de alterar código.

## Produto

Explicador de extrato de investimento para o Hacklab Glina 2026 (Desafio 3). O produto responde **quanto tenho, o que mudou e por quê** com atribuição de fundo, dólar, taxas e efeito combinado, rastreabilidade linha a linha, assistente com citação e visão de assessor/gestor.

## Stack

- `web/`: React 19, Vite, TypeScript, React Router. CSS global em `web/src/styles/global.css`.
- `server/`: Express 5, TypeScript, Prisma 7, PostgreSQL 16, Zod, decimal.js, pdf-lib.
- `docker-compose.yml`: Postgres, API e web (Nginx).
- Testes: Jest no servidor; smoke de navegador com Playwright Core em `web/scripts/smoke.mjs`.

## Regras de código

1. **Leia antes de editar.** Não presuma conteúdo.
2. **Camadas do servidor:** `Route → Controller → Service → Repository (interface) → Implementation`.
   - Controller: parse → chamar serviço → responder. Sem regra de negócio, sem log.
   - Service: Zod, orquestração, `logger.info` de entrada/saída, `logger.error` e rethrow.
   - Repository: acesso a dados, retorno gracioso, log apenas de erro.
   - DI por construtor; instâncias em `server/src/repositories/index.ts`.
3. **Dinheiro nunca em float.** Use `Decimal` no motor e `Prisma.Decimal`/strings decimais na API. O frontend só formata; não calcula.
4. **Motor puro.** `server/src/domain/attribution/` não importa Prisma, Express, relógio ou aleatoriedade. O mesmo input produz o mesmo checksum.
5. **Identidade contábil obrigatória.** Todo mês deve fechar:
   `fechamento = abertura + aportes − resgates − taxas + fundo + dólar + interação`.
   Se não fechar, o teste/seed falha.
6. **RBAC no repositório.** Investidor vê a própria carteira; assessor vê os próprios clientes; gestor vê a organização. Nunca confie apenas na UI.
7. **Demo read-only.** A única escrita é a sessão de demo (cookie HttpOnly) e o POST do assistente. Não monte rotas de billing, OAuth, upload ou admin.
8. **Sem promessa de rentabilidade.** Textos e respostas do assistente não recomendam ativos nem preveem mercado.
9. **Dados fictícios.** Nomes, valores, PDFs e séries são inventados; mantenha o aviso na UI e nos documentos.
10. **Arquivos kebab-case.** Componentes React em PascalCase; CSS em classes descritivas.
11. **Acessibilidade.** HTML semântico, foco visível, `aria-live` no assistente, tabela de fallback para gráficos, contraste AA, 44 px de alvo.
12. **Commits em inglês, Conventional Commits.**
13. **Bilíngue.** Todo texto de interface deve existir em português e inglês; português é o padrão. O seletor PT/EN fica no cabeçalho, a escolha persiste no navegador e vale para UI, assistente, PDF e fórmulas da auditoria.

## Comandos

```bash
# banco + API + web
docker compose up --build
docker compose exec server npm run db:seed

# servidor
cd server && npm test && npm run lint

# web
cd web && node node_modules/typescript/lib/tsc.js -p tsconfig.app.json
cd web && node node_modules/vite/bin/vite.js build
cd web && node scripts/smoke.mjs
```

## Estrutura

```
server/prisma/schema.prisma          models de carteira, transação, extrato, resumo
server/prisma/seed.ts                seed determinístico (12 meses × 12 clientes)
server/src/domain/attribution/       motor puro + tipos + formatação
server/src/domain/demo/              perfis e gerador de dataset
server/src/domain/statement/         PDF do extrato
server/src/services/                 dashboard, extrato, assistente, assessor, auditoria
server/src/repositories/prisma/      leituras scoped (investor, advisor, audit)
server/src/routes/                   públicas (demo) + produto (auth)
web/src/pages/                       landing, investor, statement, advisor, audit
web/src/components/                  shell, assistant, waterfall, chart, statement table
```

## Fluxo de demo

- `GET /api/demo/profiles` — lista pública dos seis perfis.
- `POST /api/demo/enter` — allowlist `marina|rafael|lucia|ana|bruno|carla`, emite cookie de acesso.
- `GET /api/demo/me` — contexto com papel, agência, assessor e investidor.
- `GET /api/dashboard?month=YYYY-MM`
- `GET /api/statements/:month` e `/pdf`
- `POST /api/assistant` — pergunta + mês; retorna resposta, citações e `refused`.
- `GET /api/advisor/overview?month=YYYY-MM`
- `GET /api/audit/reconciliation`

## Antes de finalizar

- [ ] `server` typecheck + Jest passam.
- [ ] `web` typecheck + build passam.
- [ ] smoke Playwright passa sem erro de console.
- [ ] Seed reporta 144/144 reconciliados.
- [ ] UI mobile em 390 px sem overflow de página.
- [ ] Nenhum texto promete rentabilidade ou recomenda investimento.
- [ ] UI em inglês sem resíduo de português e com `<html lang>` correto.
