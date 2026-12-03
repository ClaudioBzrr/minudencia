# Dados de apoio

Arquivos de dados da demo. Os CSVs de base vêm do **seed determinístico** (`generateDemoDataset()`), sem banco e sem interface de upload. O gabarito independente e a planilha são derivados desses CSVs.

| Arquivo | Conteúdo |
|---|---|
| [`movimentos.csv`](movimentos.csv) | 525 linhas de movimentações e posições de abertura/fechamento, com `id`, perfil, data, tipo, unidades, NAV USD, câmbio, valores em BRL/USD, tarifa, linha do extrato e `linha_id`. |
| [`gabarito-mensal.csv`](gabarito-mensal.csv) | 144 linhas (12 carteiras × 12 meses) com abertura, aportes, resgates, taxas, fundo, dólar, interação, resultado, variação, fechamento, retorno, checksum, identidade, conferência de caixa e posições recalculadas. |
| [`gabarito-independente.csv`](gabarito-independente.csv) | O mesmo recorte, recalculado em Python com `fractions.Fraction` e FIFO, sem importar o motor TypeScript. |
| [`gabarito-lotes.csv`](gabarito-lotes.csv) | 369 segmentos FIFO usados pela planilha e pelo motor independente. |
| [`gabarito.xlsx`](gabarito.xlsx) | Planilha com fórmulas: `Movimentos`, `Lotes`, `Gabarito` e `Conferencia`. |
| [`verificacao-gabarito.json`](verificacao-gabarito.json) | Resultado do comparador: 144/144, diferenças por campo e falhas. |
| [`dicionario-colunas.csv`](dicionario-colunas.csv) | Dicionário das colunas dos arquivos. |

## Como reproduzir

```bash
cd server
npm run db:export

cd ..
python3 scripts/gabarito_independente.py
node scripts/verify-gabarito.mjs
python3 scripts/build-gabarito-xlsx.py
```

O primeiro comando não abre o banco e não toca na UI. O segundo usa apenas `movimentos.csv` e a biblioteca padrão do Python; o terceiro compara os dois gabaritos; o quarto gera a planilha com fórmulas.

## Identidade conferida

```text
fechamento = abertura + aportes − resgates − taxas + fundo + dólar + interação
```

O gabarito inclui `soma_identidade_brl` e `diferenca_brl`. Nesta geração:

- **144/144** resumos com `fecha = sim`;
- **0** diferenças acima de R$ 0,05;
- todas as 525 movimentações/posições mapeadas para `linha_extrato` e `linha_id`.

## Segunda conta

O gabarito também traz uma conferência independente do motor FIFO:

```text
resultado_caixa = (fechamento em unidades × NAV × câmbio)
                − (abertura em unidades × NAV × câmbio)
                − aportes
                + resgates
```

`resultado_caixa_brl`, `diferenca_caixa_brl`, `posicao_abertura_brl`, `posicao_fechamento_brl` e `fecha_caixa` mostram se o resultado reportado e as duas posições batem. Nesta geração, **144/144** também passam nessa segunda conta.

## Terceiro caminho — Python com frações exatas

`scripts/gabarito_independente.py` lê apenas `movimentos.csv` e reimplementa o FIFO com `Fraction`. Ele não importa o motor TypeScript, o Prisma nem os resumos do app. O comparador `scripts/verify-gabarito.mjs` confronta campo a campo:

- **144/144** meses;
- **0** diferença em todos os componentes;
- tolerância automatizada de R$ 0,005.

O workflow `gabarito` do GitHub Actions roda o Python, o comparador e a geração da planilha, e publica os artefatos.

## Planilha com fórmulas

`gabarito.xlsx` é o terceiro caminho para leitura humana:

- `Movimentos` — CSV cru;
- `Lotes` — segmentos FIFO com fórmulas de efeito;
- `Gabarito` — `SUMIFS`, `ROUND`, identidade, caixa e ajuste;
- `Conferencia` — fórmulas comparadas ao gabarito do app;
- `Leia-me` — convenções e comando de reprodução.

O Excel/LibreOffice recalcula as fórmulas. A conferência automática continua sendo Python + Node no CI.

## Convenções

- CSV com separador vírgula, campos entre aspas e decimais com ponto.
- Em `movimentos.csv`, `valor_brl` e `valor_usd` têm sinal: aporte positivo; resgate e taxa negativos. `tarifa_brl` é positiva como custo.
- `linha_extrato` é o número da linha citável no extrato; `linha_id` é o identificador estável usado pela aplicação.
- Dados 100% fictícios. O gabarito é um artefato de demonstração, não um documento oficial.
