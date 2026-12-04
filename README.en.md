# Minudência

**The statement that explains itself.**

**Hacklab Glina 2026 · Challenge 3 — A statement anyone can understand.**

[![CI](https://github.com/ClaudioBzrr/minudencia/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ClaudioBzrr/minudencia/actions/workflows/ci.yml)

> The statement is mathematically correct. And yet the investor does not know whether they gained or lost.
> Minudência answers the three questions that matter — **how much I have, what changed and why** — in 30 seconds, with every number tied to the statement line that produced it.

![Landing](docs/screenshots/landing-en.png)

**English** · [Português](README.md)

## Pitch video

[Watch the pitch (3:00)](docs/video/minudencia-pitch.mp4) · [script, subtitles and notes](docs/video/pitch.md)

The full pitch follows the Hacklab structure — hook, problem, solution with demo, impact and closing — in launch-film language: kinetic typography, animated cards, product footage, Lina on screen and distinct transitions between sections.

Also available: [launch teaser (1:30)](docs/video/minudencia-launch.mp4) · [extended demo (1:56)](docs/video/minudencia-demo.mp4) · [demo notes](docs/video/README.md).

## The demo

- **Investor:** [https://minudencia.emvoltadafogueira.xyz](https://minudencia.emvoltadafogueira.xyz) → *View Marina's statement*
- **Advisor:** *Enter as advisor* (Ana, Aurora) or *Bruno* (Meridiano)
- **Manager:** *Enter as manager* (Carla, both agencies)
- **No login, no install, no sign-up.** All data is fictional and the environment is read-only.
- **Profiles:** `marina`, `rafael`, `lucia`, `ana`, `bruno`, `carla`.
- **Language:** use the **PT / EN** switch in the header. Portuguese is the default; the choice is stored in the browser and applies to the UI, the assistant, the PDF and the audit formulas.
- **Assistant:** Lina floating button in the corner. On desktop, the chat opens automatically on the first investor statement visit, once per session; on mobile, only the button is shown.

### Two-minute walkthrough

1. Enter as **Marina** and read the first fold: portfolio value in BRL and USD, change, result and how much came from contributions.
2. Switch the month to **September 2026** and see a negative month explained without hiding the loss.
3. Click **"view fund lines in the statement"** and check the highlight on the lines that form the number.
4. Ask **"How much did I pay in fees this year?"** and open the citation for the source line.
5. Switch to **Ana** and ask **"Which clients had a negative month in September?"**.
6. Switch to **Carla** and ask **"Which agency raised the most in September?"**.
7. Open **Audit** and see 144/144 reconciled months, the formulas and the checksums.

## What is implemented

| Surface | What it does |
|---|---|
| **30-second summary** | Portfolio value in BRL/USD, month change, investment result separated from contributions, and a plain-language narrative. |
| **Attribution** | Separates the fund, dollar, fee and combined (unit × FX) effects. The sum reconciles exactly to the result. |
| **Traceability** | Every component and every assistant answer points to the statement line (`line 4`, `line 5`…), with visual highlighting. The **“Break the statement”** mode deletes or duplicates a line in the view and shows the calculation being refused. |
| **Negative month** | Explains losses transparently: fund, dollar, fees and the contribution effect on the balance. |
| **Ask the statement** | Natural-language assistant that answers with a citation, gives no advice and refuses when the data is insufficient. |
| **Lina** | Official Hacklab mascot used as the assistant guide, with welcome, explaining, thinking and alert poses. |
| **Advisor** | Consolidated portfolio, clients with a negative month, out-of-standard fees, contribution ranking and advisor-scoped access. |
| **Manager** | Consolidation of both agencies, ranking by agency and by advisor. |
| **Audit** | Accounting identity, **second cash-flow and position check**, formulas, per-portfolio checksum and a reconciliation report for every month. |
| **PDF** | One-page explained statement, generated from the same citable lines as the screen. |
| **Bilingual** | Portuguese and English across the UI, assistant, PDF and audit formulas. |

![Investor dashboard](docs/screenshots/investor-en.png)
![Advisor portfolio](docs/screenshots/advisor-en.png)
![Statement assistant](docs/screenshots/assistant.png)
![Break the statement: the missing line stops the calculation](docs/screenshots/proof.png)

## Architecture

```
web/     React 19 + Vite + TypeScript
server/  Express 5 + TypeScript + Prisma 7 + PostgreSQL 16
docker/  Compose + Nginx + Postgres
```

- **Frontend:** React Router, CSS tokens, custom SVG for the waterfall and history, mobile-first layout.
- **Backend:** `Route → Controller → Service → Repository` layers, Zod validation, constructor DI.
- **Database:** Prisma with `Decimal` (never `float` for money), versioned migrations and a deterministic seed.
- **PDF:** `pdf-lib`, generated on the server from the same database lines.
- **Demo session:** six-profile allowlist, HttpOnly cookie, `DEMO_MODE`, read-only routes and repository-level RBAC.
- **CI:** typecheck, Jest, build and a Playwright browser smoke test.

### Domain structure

```
server/src/domain/attribution/   pure engine (no DB, no clock)
server/src/domain/demo/          profiles and deterministic 12-month generator
server/src/domain/statement/     PDF
server/src/services/             dashboard, statement, assistant, advisor, audit
server/src/repositories/         reads scoped by organization/advisor/investor
```

## The attribution engine

Each lot has units, NAV in USD and the BRL/USD FX rate at entry. The BRL change between entry and exit (or month-end) is split into:

```text
fund effect    = units × entry FX × (closing NAV − opening NAV)
dollar effect  = units × entry NAV × (closing FX − opening FX)
interaction    = units × (closing NAV − opening NAV) × (closing FX − opening FX)
```

The three add up exactly to the lot's change. The monthly identity is:

```text
closing = opening
        + contributions
        − redemptions
        − fees
        + fund effect
        + dollar effect
        + interaction
```

Documented conventions:

- **FIFO by lot** for redemptions and fees debited in units.
- A lot from before the month enters at the previous month's close; a lot bought in the month enters on the purchase date; a redeemed lot leaves on the redemption date; the remainder is marked at month-end.
- **Result ≠ change in portfolio value.** Contributions and redemptions are flows; the result is `fund + dollar + interaction − fees`.
- **Return** uses Modified Dietz (time-weighted flows).
- **Rounding:** 6 decimals for units/NAV/FX, 2 for BRL/USD; the cent residual is explicit in the "combined effect" line.
- The frontend **does not calculate money**: the API returns decimal strings and the client only formats them.

Teaching example: R$ 10,000, NAV +2%, dollar −3% → fund +R$ 200, dollar −R$ 300, interaction −R$ 6, result **−R$ 106**.

## Fictional data

- **12 months** (Jan–Dec 2026) of a fictional daily NAV and USD/BRL series.
- **3 detailed profiles:** Marina (monthly contributions, a mid-year redemption), Rafael (large contribution, partial redemption) and Lúcia (monthly redemptions).
- **9 synthetic clients** for the advisor portfolio: 12 clients across 2 agencies and 2 advisors.
- **144 statements** (12 months × 12 portfolios) and **144 reconciled summaries**.
- The seed is deterministic: the same input produces the same checksum. Everything is fictional; there is no real CPF, email or market quote.

## Supporting data

- [`docs/data/movimentos.csv`](docs/data/movimentos.csv) — 525 movements and opening/closing positions, each mapped to a citable statement line and `linha_id`.
- [`docs/data/gabarito-mensal.csv`](docs/data/gabarito-mensal.csv) — 144 months with the accounting identity, checksum, difference and the second cash-flow/position check.
- [`docs/data/gabarito-independente.csv`](docs/data/gabarito-independente.csv) — the same months recalculated in Python with `Fraction` and FIFO, without importing the TypeScript engine.
- [`docs/data/gabarito.xlsx`](docs/data/gabarito.xlsx) — formula workbook with movements, lots, monthly gabarito and comparison.
- [`docs/data/dicionario-colunas.csv`](docs/data/dicionario-colunas.csv) — column dictionary for the sheets.
- Reproduce with `cd server && npm run db:export`, then `python3 scripts/gabarito_independente.py`, `node scripts/verify-gabarito.mjs` and `python3 scripts/build-gabarito-xlsx.py`. CI runs the independent engine, the comparator and generates the workbook.

## Running it

Requirements: Docker Desktop + Compose.

```bash
cp .env.example .env
# edit JWT_SECRET (>= 32 characters) and DB_PASSWORD
docker compose up --build
# in another terminal, after Postgres and the migrations:
docker compose exec server npm run db:seed
```

- Web: `http://localhost:5173`
- API: `http://localhost:3000/health`
- Postgres: `localhost:5432`

Production:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env up -d --build
docker compose exec server npm run db:seed
```

For the shared VPS with the existing Traefik and Cloudflare, use the GitHub
Actions flow described in [`docs/deploy.md`](docs/deploy.md). It deploys
`docker-compose.vps.yml`, which does not start a second Traefik.

### Tests

```bash
# server: 106 tests (engine, services, auth, RBAC)
docker compose exec server npm test

# frontend: typecheck + build
docker compose exec web npm run lint
docker compose exec web npm run build

# real browser smoke test (Chrome installed)
cd web && node scripts/smoke.mjs

# accessibility: axe-core on landing, investor, statement, audit, advisor and manager
cd web && node scripts/a11y.mjs

# bilingual flow: EN landing → investor → assistant → PDF → audit → 390px mobile
cd web && node scripts/i18n.mjs

# regenerate docs/screenshots and the share image
cd web && node scripts/capture-docs.mjs
```

The smoke test covers: landing → investor → negative question → citation → statement → audit → switch to advisor → switch to manager. The mobile script checks horizontal overflow at 390 px. `a11y.mjs` requires zero serious/critical axe violations and checks the skip link, visible focus, `prefers-reduced-motion` and mobile overflow.

## Limitations and honesty

- 100% fictional data; there is no integration with FX, custody, blockchain or Glina production.
- It does not calculate income tax, real IOF, come-cotas or tax obligations; the focus is **reading the statement**.
- The assistant covers the statement and the portfolio; it does not forecast the market, recommend assets or answer out of scope.
- The PDF is an explained visualization, not an official document.
- The demo is read-only; there is no sign-up, upload or business-data write.

## Use of artificial intelligence

This version **does not use generative AI in the product**. The assistant is a deterministic intent router over ledger query tools; the wording uses templates with numbers calculated by the engine. This guarantees that the answer cannot invent values and that every claim has a citation.

The architecture allows an optional LLM adapter for paraphrasing, but it is not required for the demo and has not been enabled. No fictional data is sent to third parties.

## Licenses

Code under MIT. Dependency and third-party component licenses in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

---

**Independent prototype.** Not affiliated with Glina. Not investment advice, an offer of securities or a financial product.
