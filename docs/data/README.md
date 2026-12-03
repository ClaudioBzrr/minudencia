# Dados de apoio

Arquivos gerados a partir do **seed determinístico** (`generateDemoDataset()`), sem banco e sem interface de upload:

| Arquivo | Conteúdo |
|---|---|
| [`movimentos.csv`](movimentos.csv) | 525 linhas de movimentações e posições de abertura/fechamento, com `id`, perfil, data, tipo, unidades, NAV USD, câmbio, valores em BRL/USD, tarifa, linha do extrato e `linha_id`. |
| [`gabarito-mensal.csv`](gabarito-mensal.csv) | 144 linhas (12 carteiras × 12 meses) com abertura, aportes, resgates, taxas, fundo, dólar, interação, resultado, variação, fechamento, retorno, checksum, identidade e diferença. |
| [`dicionario-colunas.csv`](dicionario-colunas.csv) | Dicionário das colunas dos dois arquivos. |

## Como reproduzir

```bash
cd server
npm run db:export
```

O comando não abre o banco e não toca na UI. Ele lê o mesmo gerador do `db:seed` e escreve em `docs/data/`.

## Identidade conferida

```text
fechamento = abertura + aportes − resgates − taxas + fundo + dólar + interação
```

O gabarito inclui `soma_identidade_brl` e `diferenca_brl`. Nesta geração:

- **144/144** resumos com `fecha = sim`;
- **0** diferenças acima de R$ 0,05;
- todas as 525 movimentações/posições mapeadas para `linha_extrato` e `linha_id`.

## Convenções

- CSV com separador vírgula, campos entre aspas e decimais com ponto.
- Em `movimentos.csv`, `valor_brl` e `valor_usd` têm sinal: aporte positivo; resgate e taxa negativos. `tarifa_brl` é positiva como custo.
- `linha_extrato` é o número da linha citável no extrato; `linha_id` é o identificador estável usado pela aplicação.
- Dados 100% fictícios. O gabarito é um artefato de demonstração, não um documento oficial.
