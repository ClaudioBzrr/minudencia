import { createHash } from "node:crypto";
import { Decimal } from "./decimal";
import { brl, monthLabel } from "./format";
import type {
  LedgerEntryInput,
  MonthAttribution,
  MonthAttributionInput,
  StatementLineDraft,
} from "./types";

type Lot = {
  units: Decimal;
  nav: Decimal;
  fx: Decimal;
  entryDate: string;
};

type Effects = {
  asset: Decimal;
  fx: Decimal;
  interaction: Decimal;
};

function d(value: string | number): Decimal {
  return new Decimal(value);
}

function round(value: Decimal, places: number): Decimal {
  return value.toDecimalPlaces(places, Decimal.ROUND_HALF_UP);
}

function money(value: Decimal): Decimal {
  return round(value, 2);
}

function qty(value: Decimal): Decimal {
  return round(value, 6);
}

function emptyEffects(): Effects {
  return { asset: d(0), fx: d(0), interaction: d(0) };
}

function addEffects(target: Effects, source: Effects): void {
  target.asset = target.asset.plus(source.asset);
  target.fx = target.fx.plus(source.fx);
  target.interaction = target.interaction.plus(source.interaction);
}

/**
 * Splits the BRL variation of a unit lot into asset, FX and the interaction
 * between both. The three parts always add up to the lot's total variation.
 */
function effectsForLot(lot: Lot, exitNav: Decimal, exitFx: Decimal, units: Decimal): Effects {
  const navDelta = exitNav.minus(lot.nav);
  const fxDelta = exitFx.minus(lot.fx);

  return {
    asset: units.mul(lot.fx).mul(navDelta),
    fx: units.mul(lot.nav).mul(fxDelta),
    interaction: units.mul(navDelta).mul(fxDelta),
  };
}

function daysInMonth(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

function dayOfMonth(isoDate: string): number {
  return Number(isoDate.slice(8, 10));
}

function modifiedDietzWeight(month: string, isoDate: string): Decimal {
  const total = daysInMonth(month);
  const day = dayOfMonth(isoDate);
  return d(Math.max(0, Math.min(total, total - day))).div(total);
}

function checksumOf(input: MonthAttributionInput, values: Record<string, string>): string {
  const payload = {
    month: input.month,
    opening: input.opening,
    closing: input.closing,
    entries: [...input.entries]
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
      .map((entry) => ({
        id: entry.id,
        type: entry.type,
        date: entry.date,
        units: qty(d(entry.units)).toFixed(6),
        nav: qty(d(entry.nav)).toFixed(6),
        fx: qty(d(entry.fx)).toFixed(6),
        amountBrl: money(d(entry.amountBrl)).toFixed(2),
      })),
    values,
  };

  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function buildNarrative(values: {
  month: string;
  contributionsBrl: Decimal;
  redemptionsBrl: Decimal;
  feesBrl: Decimal;
  assetEffectBrl: Decimal;
  fxEffectBrl: Decimal;
  resultBrl: Decimal;
  changeBrl: Decimal;
}): string {
  const label = monthLabel(values.month);
  const first =
    values.resultBrl.abs().lt("0.005")
      ? `Seu resultado em ${label} ficou em R$ 0,00.`
      : `Seu resultado em ${label} foi ${values.resultBrl.gte(0) ? "positivo" : "negativo"} em ${brl(
          values.resultBrl.abs(),
        )}.`;

  const assetPhrase =
    values.assetEffectBrl.gte(0)
      ? `O fundo somou ${brl(values.assetEffectBrl)}`
      : `O fundo tirou ${brl(values.assetEffectBrl.abs())}`;
  const fxPhrase =
    values.fxEffectBrl.gte(0)
      ? `o dólar somou ${brl(values.fxEffectBrl)}`
      : `o dólar tirou ${brl(values.fxEffectBrl.abs())}`;
  const feePhrase = `as taxas custaram ${brl(values.feesBrl)}`;
  const drivers = `${assetPhrase}, ${fxPhrase} e ${feePhrase}.`;

  const flowParts: string[] = [];
  if (values.contributionsBrl.gt(0)) {
    flowParts.push(`você aportou ${brl(values.contributionsBrl)}`);
  }
  if (values.redemptionsBrl.gt(0)) {
    flowParts.push(`resgatou ${brl(values.redemptionsBrl)}`);
  }
  const flowSentence =
    flowParts.length > 0
      ? `No mês, ${flowParts.join(" e ")}; por isso o patrimônio ${
          values.changeBrl.gte(0) ? "subiu" : "caiu"
        } ${brl(values.changeBrl.abs())}.`
      : "";

  return [first, drivers, flowSentence].filter(Boolean).join(" ");
}

/**
 * Pure monthly attribution engine. No DB, no clock, no locale-dependent
 * arithmetic: the same input always produces the same output (and checksum).
 *
 * Convention: every flow is an explicit unit movement on its date. Fees are
 * paid by redeeming units, so they are both a cost and a disposal. The result
 * is asset + FX + interaction − fees; contributions and redemptions are flows,
 * never returns.
 */
export function buildMonthAttribution(input: MonthAttributionInput): MonthAttribution {
  const openingUnits = qty(d(input.opening.units));
  const openingNav = qty(d(input.opening.nav));
  const openingFx = qty(d(input.opening.fx));
  const closingNav = qty(d(input.closing.nav));
  const closingFx = qty(d(input.closing.fx));

  const openingValue = openingUnits.mul(openingNav).mul(openingFx);
  const openingUsd = openingUnits.mul(openingNav);

  const effects = emptyEffects();
  const lots: Lot[] = [];
  if (openingUnits.gt(0)) {
    lots.push({ units: openingUnits, nav: openingNav, fx: openingFx, entryDate: `${input.month}-01` });
  }

  let contributions = d(0);
  let redemptions = d(0);
  let fees = d(0);
  let purchasedUnits = d(0);
  let redeemedUnits = d(0);
  let feeUnits = d(0);

  const consume = (unitsToConsume: Decimal, exitNav: Decimal, exitFx: Decimal): void => {
    let remaining = unitsToConsume;
    for (const lot of lots) {
      if (remaining.lte(0)) break;
      if (lot.units.lte(0)) continue;
      const take = Decimal.min(lot.units, remaining);
      addEffects(effects, effectsForLot(lot, exitNav, exitFx, take));
      lot.units = lot.units.minus(take);
      remaining = remaining.minus(take);
    }
    if (remaining.gt(0)) {
      throw new Error(`Insufficient units: missing ${remaining.toFixed(6)}`);
    }
  };

  const entries = [...input.entries].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    const order: Record<string, number> = { contribution: 0, redemption: 1, fee: 2 };
    return (order[a.type] ?? 9) - (order[b.type] ?? 9) || a.id.localeCompare(b.id);
  });

  for (const entry of entries) {
    const units = qty(d(entry.units));
    if (units.lte(0)) continue;

    const nav = qty(d(entry.nav));
    const fx = qty(d(entry.fx));
    const entryValue = units.mul(nav).mul(fx);
    const entryUsd = units.mul(nav);

    if (entry.type === "contribution") {
      contributions = contributions.plus(entryValue);
      purchasedUnits = purchasedUnits.plus(units);
      lots.push({ units, nav, fx, entryDate: entry.date });
      continue;
    }

    consume(units, nav, fx);
    if (entry.type === "redemption") {
      redemptions = redemptions.plus(entryValue);
      redeemedUnits = redeemedUnits.plus(units);
    } else {
      fees = fees.plus(entryValue);
      feeUnits = feeUnits.plus(units);
    }

    // Keep the USD amount in the checksum input honest: both sides use the
    // same day rates as the ledger entry.
    void entryUsd;
  }

  let closingUnits = d(0);
  for (const lot of lots) {
    if (lot.units.lte(0)) continue;
    closingUnits = closingUnits.plus(lot.units);
    addEffects(effects, effectsForLot(lot, closingNav, closingFx, lot.units));
  }

  const closingValue = closingUnits.mul(closingNav).mul(closingFx);
  const closingUsd = closingUnits.mul(closingNav);

  const openingR = money(openingValue);
  const closingR = money(closingValue);
  const contributionsR = money(contributions);
  const redemptionsR = money(redemptions);
  const feesR = money(fees);
  const assetR = money(effects.asset);
  const fxR = money(effects.fx);
  let interactionR = money(effects.interaction);

  const beforeAdjustment = openingR
    .plus(contributionsR)
    .minus(redemptionsR)
    .minus(feesR)
    .plus(assetR)
    .plus(fxR)
    .plus(interactionR);
  const residual = closingR.minus(beforeAdjustment);
  interactionR = interactionR.plus(residual);

  const resultR = assetR.plus(fxR).plus(interactionR).minus(feesR);
  const changeR = closingR.minus(openingR);

  const resultPrecise = effects.asset.plus(effects.fx).plus(effects.interaction).minus(fees);
  const denominator = entries.reduce((acc, entry) => {
    const units = qty(d(entry.units));
    if (units.lte(0)) return acc;
    const value = units.mul(qty(d(entry.nav))).mul(qty(d(entry.fx)));
    const weight = modifiedDietzWeight(input.month, entry.date);
    if (entry.type === "contribution") return acc.plus(value.mul(weight));
    return acc.minus(value.mul(weight));
  }, openingValue);
  const returnPct = denominator.gt(0)
    ? round(resultPrecise.div(denominator).mul(100), 4)
    : d(0);

  const reconciled = residual.abs().lte("0.05");

  const lines: StatementLineDraft[] = [];
  let lineNumber = 1;

  lines.push({
    lineNumber: lineNumber++,
    kind: "opening",
    occurredAt: `${input.month}-01`,
    description: "Saldo inicial",
    amountBrl: openingR.toFixed(2),
    amountUsd: money(openingUsd).toFixed(2),
    fxRate: openingFx.toFixed(6),
    units: openingUnits.toFixed(6),
    navUsd: openingNav.toFixed(6),
    metadata: null,
  });

  for (const entry of entries) {
    const units = qty(d(entry.units));
    if (units.lte(0)) continue;
    const nav = qty(d(entry.nav));
    const fx = qty(d(entry.fx));
    const value = money(units.mul(nav).mul(fx));
    const valueUsd = money(units.mul(nav));
    const negative = entry.type !== "contribution";
    const sign = negative ? -1 : 1;

    lines.push({
      lineNumber: lineNumber++,
      kind: entry.type,
      occurredAt: entry.date,
      description:
        entry.description ??
        (entry.type === "contribution"
          ? "Aporte"
          : entry.type === "redemption"
            ? "Resgate"
            : "Taxa da estrutura"),
      amountBrl: value.mul(sign).toFixed(2),
      amountUsd: valueUsd.mul(sign).toFixed(2),
      fxRate: fx.toFixed(6),
      units: units.toFixed(6),
      navUsd: nav.toFixed(6),
      metadata: null,
    });
  }

  lines.push({
    lineNumber: lineNumber++,
    kind: "asset_effect",
    occurredAt: null,
    description: "Variação do valor da cota (em USD)",
    amountBrl: assetR.toFixed(2),
    amountUsd: null,
    fxRate: null,
    units: null,
    navUsd: null,
    metadata: { formula: "unidades × câmbio de entrada × (NAV saída − NAV entrada)" },
  });

  lines.push({
    lineNumber: lineNumber++,
    kind: "fx_effect",
    occurredAt: null,
    description: "Variação do dólar",
    amountBrl: fxR.toFixed(2),
    amountUsd: null,
    fxRate: null,
    units: null,
    navUsd: null,
    metadata: { formula: "unidades × NAV de entrada × (câmbio saída − câmbio entrada)" },
  });

  lines.push({
    lineNumber: lineNumber++,
    kind: "interaction",
    occurredAt: null,
    description: "Efeito combinado (cota × dólar)",
    amountBrl: interactionR.toFixed(2),
    amountUsd: null,
    fxRate: null,
    units: null,
    navUsd: null,
    metadata: {
      formula: "unidades × (NAV saída − NAV entrada) × (câmbio saída − câmbio entrada)",
      roundingAdjustmentBrl: residual.toFixed(2),
    },
  });

  lines.push({
    lineNumber: lineNumber++,
    kind: "closing",
    occurredAt: null,
    description: "Saldo final",
    amountBrl: closingR.toFixed(2),
    amountUsd: money(closingUsd).toFixed(2),
    fxRate: closingFx.toFixed(6),
    units: closingUnits.toFixed(6),
    navUsd: closingNav.toFixed(6),
    metadata: null,
  });

  const narrative = buildNarrative({
    month: input.month,
    contributionsBrl: contributionsR,
    redemptionsBrl: redemptionsR,
    feesBrl: feesR,
    assetEffectBrl: assetR,
    fxEffectBrl: fxR,
    resultBrl: resultR,
    changeBrl: changeR,
  });

  const unitDiff = openingUnits.plus(purchasedUnits).minus(redeemedUnits).minus(feeUnits).minus(closingUnits);

  const checksum = checksumOf(input, {
    openingBrl: openingR.toFixed(2),
    closingBrl: closingR.toFixed(2),
    contributionsBrl: contributionsR.toFixed(2),
    redemptionsBrl: redemptionsR.toFixed(2),
    feesBrl: feesR.toFixed(2),
    assetEffectBrl: assetR.toFixed(2),
    fxEffectBrl: fxR.toFixed(2),
    interactionBrl: interactionR.toFixed(2),
    resultBrl: resultR.toFixed(2),
    closingUnits: closingUnits.toFixed(6),
    unitDiff: unitDiff.toFixed(6),
    reconciled: String(reconciled),
  });

  if (!unitDiff.abs().lte("0.000001")) {
    throw new Error(`Unit reconciliation failed for ${input.month}: ${unitDiff.toFixed(6)}`);
  }

  return {
    month: input.month,
    openingBrl: openingR.toFixed(2),
    closingBrl: closingR.toFixed(2),
    openingUsd: money(openingUsd).toFixed(2),
    closingUsd: money(closingUsd).toFixed(2),
    openingUnits: openingUnits.toFixed(6),
    closingUnits: closingUnits.toFixed(6),
    openingNavUsd: openingNav.toFixed(6),
    closingNavUsd: closingNav.toFixed(6),
    openingFxRate: openingFx.toFixed(6),
    closingFxRate: closingFx.toFixed(6),
    contributionsBrl: contributionsR.toFixed(2),
    redemptionsBrl: redemptionsR.toFixed(2),
    feesBrl: feesR.toFixed(2),
    assetEffectBrl: assetR.toFixed(2),
    fxEffectBrl: fxR.toFixed(2),
    interactionBrl: interactionR.toFixed(2),
    resultBrl: resultR.toFixed(2),
    changeBrl: changeR.toFixed(2),
    returnPct: returnPct.toFixed(4),
    roundingAdjustmentBrl: residual.toFixed(2),
    reconciled,
    checksum,
    narrative,
    lines,
  };
}
