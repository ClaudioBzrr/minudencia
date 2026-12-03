import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { generateDemoDataset, type DemoInvestor } from "../src/domain/demo/dataset";
import { Decimal } from "../src/domain/attribution/decimal";
import { checkMonthlyCash } from "../src/domain/attribution/cash-check";
import type { StatementLineDraft } from "../src/domain/attribution/types";

const OUTPUT_DIR = resolve(__dirname, "../../docs/data");

const FLOW_KINDS = new Set(["contribution", "redemption", "fee"]);

const TYPE_PT: Record<string, string> = {
  contribution: "aporte",
  redemption: "resgate",
  fee: "taxa",
  opening: "abertura",
  closing: "fechamento",
};

function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
}

function cell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function csv(rows: Array<Array<unknown>>): string {
  return rows.map((row) => row.map(cell).join(",")).join("\n") + "\n";
}

function lineId(portfolioKey: string, month: string, lineNumber: number): string {
  return `line-${portfolioKey}-${month}-${lineNumber}`;
}

function flowLineKey(portfolioKey: string, month: string, kind: string, date: string | null, amount: string): string {
  return [portfolioKey, month, kind, date ?? "", Math.abs(Number(amount)).toFixed(2)].join("|");
}

function buildLineIndex(investor: DemoInvestor): {
  flowLines: Map<string, StatementLineDraft>;
  openingByMonth: Map<string, StatementLineDraft>;
  closingByMonth: Map<string, StatementLineDraft>;
  duplicates: string[];
} {
  const flowLines = new Map<string, StatementLineDraft>();
  const openingByMonth = new Map<string, StatementLineDraft>();
  const closingByMonth = new Map<string, StatementLineDraft>();
  const duplicates: string[] = [];

  for (const statement of investor.statements) {
    for (const line of statement.lines) {
      if (line.kind === "opening") openingByMonth.set(statement.month, line);
      if (line.kind === "closing") closingByMonth.set(statement.month, line);
      if (!FLOW_KINDS.has(line.kind)) continue;

      const key = flowLineKey(investor.portfolioKey, statement.month, line.kind, line.occurredAt, line.amountBrl);
      if (flowLines.has(key)) duplicates.push(`${investor.portfolioKey} ${statement.month} ${line.kind} ${line.occurredAt}`);
      else flowLines.set(key, line);
    }
  }

  return { flowLines, openingByMonth, closingByMonth, duplicates };
}

function buildMovementRows(investor: DemoInvestor, statementByMonth: Map<string, ReturnType<typeof buildLineIndex>>): {
  rows: Array<Array<unknown>>;
  missing: string[];
} {
  const rows: Array<Array<unknown>> = [];
  const missing: string[] = [];
  const { flowLines, openingByMonth, closingByMonth, duplicates } = statementByMonth.get(investor.portfolioKey)!;

  if (duplicates.length > 0) {
    throw new Error(`Duplicate flow lines in ${investor.portfolioKey}: ${duplicates.join(", ")}`);
  }

  for (const summary of investor.summaries) {
    const month = summary.month;
    const statement = investor.statements.find((item) => item.month === month);
    const opening = openingByMonth.get(month);
    const closing = closingByMonth.get(month);

    rows.push([
      `pos-${investor.portfolioKey}-${month}-abertura`,
      investor.displayName,
      investor.portfolioLabel,
      month,
      `${month}-01`,
      TYPE_PT.opening,
      summary.openingUnits,
      summary.openingNavUsd,
      "USD",
      summary.openingFxRate,
      summary.openingBrl,
      summary.openingUsd,
      "0.00",
      "Saldo inicial",
      opening?.lineNumber ?? "",
      opening ? lineId(investor.portfolioKey, month, opening.lineNumber) : "",
    ]);

    const transactions = investor.transactions
      .filter((transaction) => transaction.month === month)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    for (const transaction of transactions) {
      const line = flowLines.get(
        flowLineKey(investor.portfolioKey, month, transaction.type, transaction.date, transaction.amountBrl),
      );
      if (!line) {
        missing.push(`${investor.portfolioKey} ${month} ${transaction.id}`);
        continue;
      }

      const sign = transaction.type === "contribution" ? 1 : -1;
      const amountBrl = new Decimal(transaction.amountBrl).mul(sign).toFixed(2);
      const amountUsd = new Decimal(transaction.amountUsd).mul(sign).toFixed(2);

      rows.push([
        transaction.id,
        investor.displayName,
        investor.portfolioLabel,
        month,
        transaction.date,
        TYPE_PT[transaction.type],
        transaction.units,
        transaction.navUsd,
        "USD",
        transaction.fxRate,
        amountBrl,
        amountUsd,
        transaction.feeBrl,
        transaction.description,
        line.lineNumber,
        lineId(investor.portfolioKey, month, line.lineNumber),
      ]);
    }

    rows.push([
      `pos-${investor.portfolioKey}-${month}-fechamento`,
      investor.displayName,
      investor.portfolioLabel,
      month,
      lastDayOfMonth(month),
      TYPE_PT.closing,
      summary.closingUnits,
      summary.closingNavUsd,
      "USD",
      summary.closingFxRate,
      summary.closingBrl,
      summary.closingUsd,
      "0.00",
      "Saldo final",
      closing?.lineNumber ?? "",
      closing ? lineId(investor.portfolioKey, month, closing.lineNumber) : "",
    ]);

    if (!statement) throw new Error(`Missing statement for ${investor.portfolioKey} ${month}`);
  }

  return { rows, missing };
}

function buildSummaryRows(investor: DemoInvestor): {
  rows: Array<Array<unknown>>;
  divergences: string[];
} {
  const rows: Array<Array<unknown>> = [];
  const divergences: string[] = [];

  for (const summary of investor.summaries) {
    const statement = investor.statements.find((item) => item.month === summary.month);
    const identity = new Decimal(summary.openingBrl)
      .plus(summary.contributionsBrl)
      .minus(summary.redemptionsBrl)
      .minus(summary.feesBrl)
      .plus(summary.assetEffectBrl)
      .plus(summary.fxEffectBrl)
      .plus(summary.interactionBrl);
    const difference = new Decimal(summary.closingBrl).minus(identity);
    const reconciled = summary.reconciled && difference.abs().lte("0.05");
    const cash = checkMonthlyCash(summary);

    if (!reconciled) {
      divergences.push(`${investor.portfolioKey} ${summary.month} diff=${difference.toFixed(2)}`);
    }
    if (!cash.reconciled) {
      divergences.push(`${investor.portfolioKey} ${summary.month} cash=${cash.maxDifference}`);
    }

    rows.push([
      `${investor.portfolioKey}-${summary.month}`,
      investor.displayName,
      investor.portfolioLabel,
      summary.month,
      summary.reconciled ? "reconciliado" : "divergente",
      summary.checksum,
      summary.openingBrl,
      summary.contributionsBrl,
      summary.redemptionsBrl,
      summary.feesBrl,
      summary.assetEffectBrl,
      summary.fxEffectBrl,
      summary.interactionBrl,
      summary.resultBrl,
      summary.changeBrl,
      summary.closingBrl,
      summary.returnPct,
      summary.openingUnits,
      summary.closingUnits,
      summary.openingNavUsd,
      summary.closingNavUsd,
      summary.openingFxRate,
      summary.closingFxRate,
      summary.roundingAdjustmentBrl,
      identity.toFixed(2),
      difference.toFixed(2),
      cash.resultFromCash,
      cash.cashDifference,
      cash.openingPosition,
      cash.closingPosition,
      cash.openingPositionDifference,
      cash.closingPositionDifference,
      cash.reconciled ? "sim" : "não",
      statement?.lines.length ?? 0,
      reconciled ? "sim" : "não",
    ]);
  }

  return { rows, divergences };
}

function main(): void {
  console.log("Export: generating deterministic demo dataset...");
  const dataset = generateDemoDataset();
  const statementIndex = new Map(
    dataset.investors.map((investor) => [investor.portfolioKey, buildLineIndex(investor)]),
  );

  const movementHeader = [
    "id",
    "perfil",
    "carteira",
    "mes",
    "data",
    "tipo",
    "quantidade",
    "preco_unitario_usd",
    "moeda",
    "cambio_aplicado",
    "valor_brl",
    "valor_usd",
    "tarifa_brl",
    "descricao",
    "linha_extrato",
    "linha_id",
  ];
  const summaryHeader = [
    "id",
    "perfil",
    "carteira",
    "mes",
    "status",
    "checksum",
    "abertura_brl",
    "aportes_brl",
    "resgates_brl",
    "taxas_brl",
    "efeito_fundo_brl",
    "efeito_dolar_brl",
    "efeito_combinado_brl",
    "resultado_brl",
    "variacao_brl",
    "fechamento_brl",
    "retorno_pct",
    "unidades_abertura",
    "unidades_fechamento",
    "nav_abertura_usd",
    "nav_fechamento_usd",
    "cambio_abertura",
    "cambio_fechamento",
    "ajuste_arredondamento_brl",
    "soma_identidade_brl",
    "diferenca_brl",
    "resultado_caixa_brl",
    "diferenca_caixa_brl",
    "posicao_abertura_brl",
    "posicao_fechamento_brl",
    "diferenca_posicao_abertura_brl",
    "diferenca_posicao_fechamento_brl",
    "fecha_caixa",
    "linhas_extrato",
    "fecha",
  ];

  const movementRows: Array<Array<unknown>> = [movementHeader];
  const summaryRows: Array<Array<unknown>> = [summaryHeader];
  const missingLines: string[] = [];
  const divergences: string[] = [];

  for (const investor of dataset.investors) {
    const movements = buildMovementRows(investor, statementIndex);
    const summaries = buildSummaryRows(investor);
    movementRows.push(...movements.rows);
    summaryRows.push(...summaries.rows);
    missingLines.push(...movements.missing);
    divergences.push(...summaries.divergences);
  }

  if (missingLines.length > 0) {
    throw new Error(`Missing statement line for ledger entries: ${missingLines.join(", ")}`);
  }
  if (divergences.length > 0) {
    throw new Error(`Unreconciled monthly summaries: ${divergences.join(", ")}`);
  }
  if (summaryRows.length - 1 !== 144) {
    throw new Error(`Expected 144 monthly summaries, got ${summaryRows.length - 1}`);
  }

  const dictionary = [
    ["arquivo", "coluna", "descricao", "tipo", "exemplo"],
    ["movimentos.csv", "id", "Identificador da movimentação ou da posição de abertura/fechamento.", "texto", "tx-marina-2026-09-01"],
    ["movimentos.csv", "perfil", "Nome fictício do investidor.", "texto", "Marina Costa"],
    ["movimentos.csv", "carteira", "Rótulo da carteira.", "texto", "Carteira principal"],
    ["movimentos.csv", "mes", "Mês contábil no formato YYYY-MM.", "texto", "2026-09"],
    ["movimentos.csv", "data", "Data da movimentação ou da posição.", "data", "2026-09-05"],
    ["movimentos.csv", "tipo", "aporte, resgate, taxa, abertura ou fechamento.", "texto", "aporte"],
    ["movimentos.csv", "quantidade", "Unidades de cota movimentadas ou em posição.", "decimal", "35.144110"],
    ["movimentos.csv", "preco_unitario_usd", "NAV em USD na data da movimentação.", "decimal", "10.806742"],
    ["movimentos.csv", "moeda", "Moeda do preço unitário (o valor em reais também está no arquivo).", "texto", "USD"],
    ["movimentos.csv", "cambio_aplicado", "Câmbio BRL/USD usado na data.", "decimal", "4.984962"],
    ["movimentos.csv", "valor_brl", "Valor em reais com sinal: aporte positivo; resgate e taxa negativos.", "decimal", "-25.27"],
    ["movimentos.csv", "valor_usd", "Valor em dólar com o mesmo sinal de valor_brl.", "decimal", "-5.01"],
    ["movimentos.csv", "tarifa_brl", "Tarifa explícita do movimento; positiva como custo.", "decimal", "25.27"],
    ["movimentos.csv", "descricao", "Descrição legível do movimento.", "texto", "Taxa da estrutura"],
    ["movimentos.csv", "linha_extrato", "Número da linha correspondente no extrato.", "inteiro", "3"],
    ["movimentos.csv", "linha_id", "Identificador estável da linha citável.", "texto", "line-marina-2026-09-1"],
    ["gabarito-mensal.csv", "id", "Identificador da carteira e do mês.", "texto", "marina-2026-09"],
    ["gabarito-mensal.csv", "perfil", "Nome fictício do investidor.", "texto", "Marina Costa"],
    ["gabarito-mensal.csv", "carteira", "Rótulo da carteira.", "texto", "Carteira principal"],
    ["gabarito-mensal.csv", "mes", "Mês contábil no formato YYYY-MM.", "texto", "2026-09"],
    ["gabarito-mensal.csv", "status", "reconciliado ou divergente, segundo o motor.", "texto", "reconciliado"],
    ["gabarito-mensal.csv", "checksum", "SHA-256 determinístico do mês.", "texto", "a37bbb...59e3"],
    ["gabarito-mensal.csv", "abertura_brl", "Saldo inicial em reais.", "decimal", "31587.24"],
    ["gabarito-mensal.csv", "aportes_brl", "Aportes do mês em reais; fluxo, não resultado.", "decimal", "2000.00"],
    ["gabarito-mensal.csv", "resgates_brl", "Resgates do mês em reais; fluxo, não resultado.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "taxas_brl", "Taxas explícitas do mês em reais.", "decimal", "25.27"],
    ["gabarito-mensal.csv", "efeito_fundo_brl", "Efeito da variação da cota em reais.", "decimal", "-1772.73"],
    ["gabarito-mensal.csv", "efeito_dolar_brl", "Efeito da variação cambial em reais.", "decimal", "506.53"],
    ["gabarito-mensal.csv", "efeito_combinado_brl", "Interação cota × câmbio, incluindo o resíduo de arredondamento.", "decimal", "-26.73"],
    ["gabarito-mensal.csv", "resultado_brl", "Resultado do investimento: fundo + dólar + interação − taxas.", "decimal", "-1318.20"],
    ["gabarito-mensal.csv", "variacao_brl", "Variação do patrimônio: resultado + aportes − resgates.", "decimal", "681.80"],
    ["gabarito-mensal.csv", "fechamento_brl", "Saldo final em reais.", "decimal", "32269.04"],
    ["gabarito-mensal.csv", "retorno_pct", "Retorno percentual pelo método Modified Dietz.", "decimal", "-3.9640"],
    ["gabarito-mensal.csv", "unidades_abertura", "Unidades de cota na abertura.", "decimal", "556.962083"],
    ["gabarito-mensal.csv", "unidades_fechamento", "Unidades de cota no fechamento.", "decimal", "591.642879"],
    ["gabarito-mensal.csv", "nav_abertura_usd", "NAV de abertura em USD.", "decimal", "11.408449"],
    ["gabarito-mensal.csv", "nav_fechamento_usd", "NAV de fechamento em USD.", "decimal", "10.806742"],
    ["gabarito-mensal.csv", "cambio_abertura", "Câmbio BRL/USD de abertura.", "decimal", "4.971179"],
    ["gabarito-mensal.csv", "cambio_fechamento", "Câmbio BRL/USD de fechamento.", "decimal", "5.046980"],
    ["gabarito-mensal.csv", "ajuste_arredondamento_brl", "Resíduo de arredondamento incorporado ao efeito combinado.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "soma_identidade_brl", "abertura + aportes − resgates − taxas + fundo + dólar + combinado.", "decimal", "32269.04"],
    ["gabarito-mensal.csv", "diferenca_brl", "fechamento − soma_identidade_brl; deve ficar dentro de R$ 0,05.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "resultado_caixa_brl", "Resultado obtido por caixa: fechamento − abertura − aportes + resgates, com posições recalculadas.", "decimal", "-1318.20"],
    ["gabarito-mensal.csv", "diferenca_caixa_brl", "resultado do motor − resultado_caixa_brl; deve ficar dentro de R$ 0,05.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "posicao_abertura_brl", "abertura recalculada por unidades × NAV × câmbio.", "decimal", "31587.24"],
    ["gabarito-mensal.csv", "posicao_fechamento_brl", "fechamento recalculado por unidades × NAV × câmbio.", "decimal", "32269.04"],
    ["gabarito-mensal.csv", "diferenca_posicao_abertura_brl", "abertura armazenada − posição recalculada.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "diferenca_posicao_fechamento_brl", "fechamento armazenado − posição recalculada.", "decimal", "0.00"],
    ["gabarito-mensal.csv", "fecha_caixa", "sim quando a conferência de caixa e as duas posições ficam dentro de R$ 0,05.", "texto", "sim"],
    ["gabarito-mensal.csv", "linhas_extrato", "Quantidade de linhas citáveis no extrato do mês.", "inteiro", "7"],
    ["gabarito-mensal.csv", "fecha", "sim quando a identidade fecha e o motor marcou reconciled.", "texto", "sim"],
  ];

  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(resolve(OUTPUT_DIR, "movimentos.csv"), csv(movementRows));
  writeFileSync(resolve(OUTPUT_DIR, "gabarito-mensal.csv"), csv(summaryRows));
  writeFileSync(resolve(OUTPUT_DIR, "dicionario-colunas.csv"), csv(dictionary));

  console.log(`Export: ${movementRows.length - 1} movement/position rows`);
  console.log(`Export: ${summaryRows.length - 1} monthly summary rows`);
  console.log("Export: 144/144 months reconciled and mapped to statement lines");
  console.log(`Export: wrote ${OUTPUT_DIR}`);
}

main();
