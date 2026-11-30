export type FlowKind = "contribution" | "redemption" | "fee";

export type LedgerEntryInput = {
  id: string;
  type: FlowKind;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  units: string;
  nav: string;
  fx: string;
  amountBrl: string;
  description?: string;
};

export type MonthAttributionInput = {
  month: string;
  opening: { units: string; nav: string; fx: string };
  closing: { nav: string; fx: string };
  entries: LedgerEntryInput[];
};

export type StatementLineDraft = {
  lineNumber: number;
  kind:
    | "opening"
    | "contribution"
    | "redemption"
    | "fee"
    | "asset_effect"
    | "fx_effect"
    | "interaction"
    | "closing";
  occurredAt: string | null;
  description: string;
  amountBrl: string;
  amountUsd: string | null;
  fxRate: string | null;
  units: string | null;
  navUsd: string | null;
  metadata?: Record<string, unknown> | null;
};

export type MonthAttribution = {
  month: string;
  openingBrl: string;
  closingBrl: string;
  openingUsd: string;
  closingUsd: string;
  openingUnits: string;
  closingUnits: string;
  openingNavUsd: string;
  closingNavUsd: string;
  openingFxRate: string;
  closingFxRate: string;
  contributionsBrl: string;
  redemptionsBrl: string;
  feesBrl: string;
  assetEffectBrl: string;
  fxEffectBrl: string;
  interactionBrl: string;
  resultBrl: string;
  changeBrl: string;
  returnPct: string;
  roundingAdjustmentBrl: string;
  reconciled: boolean;
  checksum: string;
  narrative: string;
  lines: StatementLineDraft[];
};
