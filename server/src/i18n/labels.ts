import {
  brlEn,
  monthLabelEn,
} from "@/domain/attribution/format";
import type {
  PortfolioDto,
  StatementLineDto,
  SummaryDto,
} from "@/types/domain/demo";

export type Locale = "pt" | "en";

export function parseLocale(value: unknown): Locale {
  return value === "en" ? "en" : "pt";
}

const LINE_DESCRIPTIONS_EN: Record<string, string> = {
  "Saldo inicial": "Opening balance",
  "Saldo final": "Closing balance",
  "Aporte": "Contribution",
  "Aporte programado": "Scheduled contribution",
  "Resgate": "Redemption",
  "Resgate parcial": "Partial redemption",
  "Taxa da estrutura": "Structure fee",
  "Taxa de estrutura": "Structure fee",
  "Variação do valor da cota (em USD)": "Change in unit value (USD)",
  "Variação do dólar": "USD/BRL change",
  "Efeito combinado (cota × dólar)": "Combined effect (unit × FX)",
};

const LINE_KIND_EN: Record<StatementLineDto["kind"], string> = {
  opening: "Opening balance",
  closing: "Closing balance",
  contribution: "Contribution",
  redemption: "Redemption",
  fee: "Structure fee",
  asset_effect: "Change in unit value (USD)",
  fx_effect: "USD/BRL change",
  interaction: "Combined effect (unit × FX)",
};

const RISK_PROFILE_EN: Record<string, string> = {
  conservador: "Conservative",
  moderado: "Moderate",
  arrojado: "Aggressive",
};

const LINE_FORMULAS_EN: Record<string, string> = {
  "unidades × câmbio de entrada × (NAV saída − NAV entrada)":
    "units × entry FX × (closing NAV − opening NAV)",
  "unidades × NAV de entrada × (câmbio saída − câmbio entrada)":
    "units × entry NAV × (closing FX − opening FX)",
  "unidades × (NAV saída − NAV entrada) × (câmbio saída − câmbio entrada)":
    "units × (closing NAV − opening NAV) × (closing FX − opening FX)",
};

export function localizeLine(line: StatementLineDto, locale: Locale): StatementLineDto {
  if (locale === "pt") return line;
  const formula = typeof line.metadata?.formula === "string" ? line.metadata.formula : null;
  return {
    ...line,
    description: LINE_DESCRIPTIONS_EN[line.description] ?? LINE_KIND_EN[line.kind],
    metadata: formula
      ? { ...line.metadata, formula: LINE_FORMULAS_EN[formula] ?? formula }
      : line.metadata,
  };
}

export function localizePortfolio(portfolio: PortfolioDto, locale: Locale): PortfolioDto {
  if (locale === "pt") return portfolio;
  return {
    ...portfolio,
    label: portfolio.label === "Carteira principal" ? "Main portfolio" : portfolio.label,
    riskProfile: RISK_PROFILE_EN[portfolio.riskProfile.toLowerCase()] ?? portfolio.riskProfile,
  };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function narrativeEn(summary: SummaryDto): string {
  const label = monthLabelEn(summary.month);
  const result = Number(summary.resultBrl);
  const first =
    Math.abs(result) < 0.005
      ? `Your result in ${label} was R$ 0.00.`
      : `Your result in ${label} was ${result >= 0 ? "positive" : "negative"} by ${brlEn(Math.abs(result))}.`;

  const asset = Number(summary.assetEffectBrl);
  const fx = Number(summary.fxEffectBrl);
  const assetPhrase =
    asset >= 0 ? `the fund added ${brlEn(asset)}` : `the fund reduced ${brlEn(Math.abs(asset))}`;
  const fxPhrase =
    fx >= 0 ? `the dollar added ${brlEn(fx)}` : `the dollar reduced ${brlEn(Math.abs(fx))}`;
  const feePhrase = `fees cost ${brlEn(summary.feesBrl)}`;
  const drivers = `${capitalize(assetPhrase)}, ${fxPhrase} and ${feePhrase}.`;

  const flowParts: string[] = [];
  if (Number(summary.contributionsBrl) > 0) {
    flowParts.push(`you contributed ${brlEn(summary.contributionsBrl)}`);
  }
  if (Number(summary.redemptionsBrl) > 0) {
    flowParts.push(`you redeemed ${brlEn(summary.redemptionsBrl)}`);
  }
  const flowSentence =
    flowParts.length > 0
      ? `In the month, ${flowParts.join(" and ")}; the portfolio value ${
          Number(summary.changeBrl) >= 0 ? "rose" : "fell"
        } by ${brlEn(Math.abs(Number(summary.changeBrl)))}.`
      : "";

  return [first, drivers, flowSentence].filter(Boolean).join(" ");
}

export function localizeSummary(summary: SummaryDto, locale: Locale): SummaryDto {
  if (locale === "pt") return summary;
  return { ...summary, narrative: narrativeEn(summary) };
}

export function localizeFormulas(
  formulas: {
    identity: string;
    asset: string;
    fx: string;
    interaction: string;
    return: string;
  },
  locale: Locale,
) {
  if (locale === "pt") return formulas;
  return {
    identity:
      "closing = opening + contributions − redemptions − fees + asset effect + FX effect + interaction",
    asset: "units × entry FX × (closing NAV − opening NAV)",
    fx: "units × entry NAV × (closing FX − opening FX)",
    interaction: "units × (closing NAV − opening NAV) × (closing FX − opening FX)",
    return: "(closing − opening − contributions + redemptions) ÷ (opening + contributions)",
  };
}
