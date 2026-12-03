export type AppRole = "investor" | "advisor" | "manager";

export type DemoProfileKey = "marina" | "rafael" | "lucia" | "ana" | "bruno" | "carla";

export type DemoProfile = {
  key: DemoProfileKey;
  displayName: string;
  role: AppRole;
  description: string;
  route: string;
};

export type DemoContext = {
  userId: string;
  email: string;
  organizationId: string;
  organizationName: string;
  role: AppRole;
  demoKey: string;
  displayName: string;
  investorId?: string;
  advisorId?: string;
  agencyId?: string;
  agencyName?: string;
  advisorName?: string;
};

export type SummaryDto = {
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
  reconciled: boolean;
  checksum: string;
  narrative: string;
};

export type MonthPoint = {
  month: string;
  closingBrl: string;
  changeBrl: string;
  resultBrl: string;
  returnPct: string;
  reconciled: boolean;
};

export type StatementLineDto = {
  id: string;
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
  metadata: Record<string, unknown> | null;
};

export type PortfolioDto = {
  id: string;
  label: string;
  fundName: string;
  riskProfile: string;
  advisorName: string;
  agencyName: string;
};

export type DashboardResponse = {
  profile: DemoContext;
  month: string;
  months: MonthPoint[];
  summary: SummaryDto;
  portfolio: PortfolioDto;
};

export type StatementResponse = {
  profile: DemoContext;
  month: string;
  summary: SummaryDto;
  portfolio: PortfolioDto;
  lines: StatementLineDto[];
};

export type ClientRow = {
  investorId: string;
  investorName: string;
  advisorId: string;
  advisorName: string;
  agencyId: string;
  agencyName: string;
  portfolioId: string;
  closingBrl: string;
  resultBrl: string;
  changeBrl: string;
  contributionsBrl: string;
  redemptionsBrl: string;
  feesBrl: string;
  returnPct: string;
  reconciled: boolean;
};

export type RankingRow = {
  id: string;
  name: string;
  clients: number;
  closingBrl: string;
  resultBrl: string;
  contributionsBrl: string;
  redemptionsBrl: string;
  feesBrl: string;
};

export type AdvisorOverviewResponse = {
  profile: DemoContext;
  month: string;
  clients: ClientRow[];
  totals: {
    clients: number;
    closingBrl: string;
    resultBrl: string;
    contributionsBrl: string;
    redemptionsBrl: string;
    feesBrl: string;
    negativeMonths: number;
  };
  agencyRanking: RankingRow[];
  advisorRanking: RankingRow[];
};

export type AuditPortfolioRow = {
  portfolioId: string;
  investorName: string;
  advisorName: string;
  agencyName: string;
  months: number;
  reconciled: number;
  failed: number;
  cashReconciled: number;
  cashFailed: number;
  maxCashDifference: string;
  lastChecksum: string;
};

export type AuditResponse = {
  portfolios: AuditPortfolioRow[];
  totals: {
    portfolios: number;
    months: number;
    reconciled: number;
    failed: number;
    cashReconciled: number;
    cashFailed: number;
    maxCashDifference: string;
  };
  formulas: {
    identity: string;
    asset: string;
    fx: string;
    interaction: string;
    return: string;
  };
};

export type AssistantCitation =
  | {
      kind: "statement_line";
      month: string;
      lineNumber: number;
      label: string;
      amountBrl: string;
      description: string;
    }
  | {
      kind: "client_summary";
      month: string;
      investorId: string;
      label: string;
      amountBrl: string;
      description: string;
    }
  | {
      kind: "ranking";
      label: string;
      amountBrl: string;
      description: string;
    };

export type AssistantResponse = {
  answer: string;
  citations: AssistantCitation[];
  intent: string;
  refused: boolean;
  tool: string;
};
