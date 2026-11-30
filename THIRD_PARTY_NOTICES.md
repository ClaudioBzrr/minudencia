# Third-party notices

This project is distributed under the MIT License (see `LICENSE.md`). The main dependencies and their licenses are listed below. Each package retains its own copyright and license text.

## Runtime

| Component | License | Use |
|---|---|---|
| React / React DOM | MIT | Web UI |
| React Router | MIT | Client routing |
| Vite | MIT | Build tooling |
| TypeScript | Apache-2.0 | Language and type checking |
| Express | MIT | HTTP API |
| Prisma / Prisma Client | Apache-2.0 | ORM and migrations |
| PostgreSQL | PostgreSQL License | Database |
| pdf-lib | MIT | Server-side PDF |
| decimal.js | MIT | Exact decimal arithmetic |
| Zod | MIT | Input validation |
| jsonwebtoken | MIT | Demo session token |
| Helmet / CORS / cookie-parser / express-rate-limit | MIT | API hardening |
| Winston / Morgan | MIT | Server logs |
| Playwright Core | Apache-2.0 | Browser smoke tests |
| axe-core | MPL-2.0 | Automated accessibility checks |

## Infrastructure

| Component | License | Use |
|---|---|---|
| Docker / Docker Compose | Apache-2.0 | Local and production runtime |
| Nginx | BSD-2-Clause | Static web server and `/api` proxy |
| Node.js | MIT | JavaScript runtime |

## Fonts and visual assets

The interface self-hosts **DM Sans** and **Newsreader**, distributed under the SIL Open Font License 1.1. The license texts are included in `web/public/fonts/DM-Sans-OFL.txt` and `web/public/fonts/Newsreader-OFL.txt`. All other SVG/CSS artwork was created for this project.

**Lina** is a third-party character supplied by Hacklab Glina for use in Hacklab projects. The official web PNGs are vendored locally from <https://hacklabglina.com/assets/img/lina/web/> (retrieved on 2026-11-30) so the demo does not hotlink another site. Her proportions and colors are preserved, and she is used only to explain cited statement data, never to recommend investments or invent rules.

- Official character page: <https://hacklabglina.com/#lina>
- Official kit: <https://hacklabglina.com/assets/img/lina/Lina_kit_Hacklab_Glina.zip>
- Inspected kit SHA-256: `f8edc2076a282d2c23f98f13afb3958dde50630db8a07f724b2eff8edf99e005`

The project's MIT license does **not** relicense the Lina character. The Hacklab page permits use in Hacklab projects but does not provide a standalone asset license or express permission for unrelated redistribution; confirm rights with the organizers before reusing the mascot outside the Hacklab context. This is an independent prototype and is not affiliated with Glina.

## Data

All names, balances, statements, exchange rates, NAV series and documents are fictional and were generated for this demonstration. No real investor, fund, custodian or market data is included.
