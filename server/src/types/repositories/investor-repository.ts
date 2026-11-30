import type { PortfolioDto, StatementLineDto, SummaryDto } from "@/types/domain/demo";

export type InvestorPortfolioRecord = PortfolioDto & {
  investorId: string;
  displayName: string;
};

export type IInvestorRepository = {
  findInvestorPortfolio: (userId: string) => Promise<InvestorPortfolioRecord | null>;
  listSummaries: (portfolioId: string) => Promise<SummaryDto[]>;
  findSummary: (portfolioId: string, month: string) => Promise<SummaryDto | null>;
  findStatement: (
    portfolioId: string,
    month: string,
  ) => Promise<{ summary: SummaryDto; lines: StatementLineDto[] } | null>;
  listFeeLines: (portfolioId: string, months: string[]) => Promise<StatementLineDto[]>;
  listEffectLines: (
    portfolioId: string,
    months: string[],
    kind: "asset_effect" | "fx_effect" | "interaction" | "fee",
  ) => Promise<StatementLineDto[]>;
};
