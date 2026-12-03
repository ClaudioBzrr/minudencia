#!/usr/bin/env node
/**
 * Compares the app's exported gabarito with the independent Python engine.
 *
 * The Python engine reads the raw movements CSV and uses Fraction arithmetic.
 * This comparator only reads CSVs and fails CI if any component diverges.
 */
import { readFileSync, writeFileSync } from "node:fs";

const APP = "docs/data/gabarito-mensal.csv";
const INDEPENDENT = "docs/data/gabarito-independente.csv";
const REPORT = "docs/data/verificacao-gabarito.json";

const MONEY_FIELDS = [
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
  "resultado_caixa_brl",
  "diferenca_caixa_brl",
  "diferenca_brl",
];
const UNIT_FIELDS = ["unidades_abertura", "unidades_fechamento"];
const RETURN_FIELDS = ["retorno_pct"];

const TOLERANCES = {
  money: 0.005,
  units: 0.000001,
  return: 0.0001,
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const [header, ...data] = rows;
  return data.map((values) =>
    Object.fromEntries(header.map((name, index) => [name, values[index] ?? ""])),
  );
}

function key(row) {
  return `${row.perfil}|${row.mes}`;
}

function compareField(appRow, independentRow, field, tolerance) {
  const appValue = Number(appRow[field]);
  const independentValue = Number(independentRow[field]);
  if (!Number.isFinite(appValue) || !Number.isFinite(independentValue)) {
    return { field, app: appRow[field], independent: independentRow[field], difference: null };
  }
  const difference = Math.abs(appValue - independentValue);
  return difference > tolerance
    ? { field, app: appValue, independent: independentValue, difference }
    : null;
}

const appRows = parseCsv(readFileSync(APP, "utf8"));
const independentRows = parseCsv(readFileSync(INDEPENDENT, "utf8"));
const appByKey = new Map(appRows.map((row) => [key(row), row]));
const independentByKey = new Map(independentRows.map((row) => [key(row), row]));
const allKeys = new Set([...appByKey.keys(), ...independentByKey.keys()]);
const failures = [];
const maxDifferences = Object.fromEntries([
  ...MONEY_FIELDS.map((field) => [field, 0]),
  ...UNIT_FIELDS.map((field) => [field, 0]),
  ...RETURN_FIELDS.map((field) => [field, 0]),
]);

for (const rowKey of allKeys) {
  const appRow = appByKey.get(rowKey);
  const independentRow = independentByKey.get(rowKey);
  if (!appRow) {
    failures.push(`${rowKey}: missing in app gabarito`);
    continue;
  }
  if (!independentRow) {
    failures.push(`${rowKey}: missing in independent gabarito`);
    continue;
  }

  for (const field of MONEY_FIELDS) {
    const result = compareField(appRow, independentRow, field, TOLERANCES.money);
    maxDifferences[field] = Math.max(
      maxDifferences[field],
      Number.isFinite(result?.difference) ? result.difference : 0,
    );
    if (result) failures.push(`${rowKey}: ${field} app=${result.app} independent=${result.independent}`);
  }
  for (const field of UNIT_FIELDS) {
    const result = compareField(appRow, independentRow, field, TOLERANCES.units);
    maxDifferences[field] = Math.max(
      maxDifferences[field],
      Number.isFinite(result?.difference) ? result.difference : 0,
    );
    if (result) failures.push(`${rowKey}: ${field} app=${result.app} independent=${result.independent}`);
  }
  for (const field of RETURN_FIELDS) {
    const result = compareField(appRow, independentRow, field, TOLERANCES.return);
    maxDifferences[field] = Math.max(
      maxDifferences[field],
      Number.isFinite(result?.difference) ? result.difference : 0,
    );
    if (result) failures.push(`${rowKey}: ${field} app=${result.app} independent=${result.independent}`);
  }

  if (independentRow.status !== "reconciliado") {
    failures.push(`${rowKey}: independent status=${independentRow.status}`);
  }
}

const maxDifference = Object.values(maxDifferences).reduce((max, value) => Math.max(max, value), 0);
const report = {
  generatedAt: new Date().toISOString(),
  appRows: appRows.length,
  independentRows: independentRows.length,
  matchedKeys: allKeys.size,
  tolerance: TOLERANCES,
  maxDifference,
  maxDifferences,
  failures,
};
writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);

console.log(
  `Gabarito: app=${appRows.length} independent=${independentRows.length} maxDifference=${maxDifference}`,
);
if (failures.length > 0) {
  for (const failure of failures.slice(0, 20)) console.error(` - ${failure}`);
  console.error(`Gabarito FAILED with ${failures.length} difference(s)`);
  process.exitCode = 1;
} else {
  console.log("Gabarito OK: all monthly components match");
}
console.log(`Report: ${REPORT}`);
