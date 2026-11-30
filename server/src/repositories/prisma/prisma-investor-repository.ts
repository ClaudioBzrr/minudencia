import { prisma } from "@/prisma";
import { logger } from "@/logger";
import type { StatementLineDto, SummaryDto } from "@/types/domain/demo";
import type { IInvestorRepository, InvestorPortfolioRecord } from "@/types/repositories/investor-repository";

type SummaryRow = {
  month: string;
  openingBrl: { toString(): string };
  closingBrl: { toString(): string };
  openingUsd: { toString(): string };
  closingUsd: { toString(): string };
  openingUnits: { toString(): string };
  closingUnits: { toString(): string };
  openingNavUsd: { toString(): string };
  closingNavUsd: { toString(): string };
  openingFxRate: { toString(): string };
  closingFxRate: { toString(): string };
  contributionsBrl: { toString(): string };
  redemptionsBrl: { toString(): string };
  feesBrl: { toString(): string };
  assetEffectBrl: { toString(): string };
  fxEffectBrl: { toString(): string };
  interactionBrl: { toString(): string };
  resultBrl: { toString(): string };
  changeBrl: { toString(): string };
  returnPct: { toString(): string };
  reconciled: boolean;
  checksum: string;
  narrative: string;
};

type LineRow = {
  id: string;
  lineNumber: number;
  kind: StatementLineDto["kind"];
  occurredAt: Date | null;
  description: string;
  amountBrl: { toString(): string };
  amountUsd: { toString(): string } | null;
  fxRate: { toString(): string } | null;
  units: { toString(): string } | null;
  navUsd: { toString(): string } | null;
  metadata: unknown;
};

function summaryDto(row: SummaryRow): SummaryDto {
  return {
    month: row.month,
    openingBrl: row.openingBrl.toString(),
    closingBrl: row.closingBrl.toString(),
    openingUsd: row.openingUsd.toString(),
    closingUsd: row.closingUsd.toString(),
    openingUnits: row.openingUnits.toString(),
    closingUnits: row.closingUnits.toString(),
    openingNavUsd: row.openingNavUsd.toString(),
    closingNavUsd: row.closingNavUsd.toString(),
    openingFxRate: row.openingFxRate.toString(),
    closingFxRate: row.closingFxRate.toString(),
    contributionsBrl: row.contributionsBrl.toString(),
    redemptionsBrl: row.redemptionsBrl.toString(),
    feesBrl: row.feesBrl.toString(),
    assetEffectBrl: row.assetEffectBrl.toString(),
    fxEffectBrl: row.fxEffectBrl.toString(),
    interactionBrl: row.interactionBrl.toString(),
    resultBrl: row.resultBrl.toString(),
    changeBrl: row.changeBrl.toString(),
    returnPct: row.returnPct.toString(),
    reconciled: row.reconciled,
    checksum: row.checksum,
    narrative: row.narrative,
  };
}

function lineDto(row: LineRow): StatementLineDto {
  return {
    id: row.id,
    lineNumber: row.lineNumber,
    kind: row.kind,
    occurredAt: row.occurredAt ? row.occurredAt.toISOString().slice(0, 10) : null,
    description: row.description,
    amountBrl: row.amountBrl.toString(),
    amountUsd: row.amountUsd?.toString() ?? null,
    fxRate: row.fxRate?.toString() ?? null,
    units: row.units?.toString() ?? null,
    navUsd: row.navUsd?.toString() ?? null,
    metadata: (row.metadata as Record<string, unknown> | null) ?? null,
  };
}

export class PrismaInvestorRepository implements IInvestorRepository {
  async findInvestorPortfolio(userId: string): Promise<InvestorPortfolioRecord | null> {
    try {
      const profile = await prisma.investorProfile.findUnique({
        where: { userId },
        select: {
          id: true,
          displayName: true,
          riskProfile: true,
          advisor: { select: { displayName: true, agency: { select: { name: true } } } },
          portfolios: {
            take: 1,
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              label: true,
              fund: { select: { name: true } },
            },
          },
        },
      });

      const portfolio = profile?.portfolios[0];
      if (!profile || !portfolio) return null;

      return {
        id: portfolio.id,
        label: portfolio.label,
        fundName: portfolio.fund.name,
        riskProfile: profile.riskProfile,
        advisorName: profile.advisor.displayName,
        agencyName: profile.advisor.agency.name,
        investorId: profile.id,
        displayName: profile.displayName,
      };
    } catch (err) {
      logger.error(`PrismaInvestorRepository.findInvestorPortfolio error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  async listSummaries(portfolioId: string): Promise<SummaryDto[]> {
    try {
      const rows = await prisma.monthlySummary.findMany({
        where: { portfolioId },
        orderBy: { month: "asc" },
      });
      return rows.map(summaryDto);
    } catch (err) {
      logger.error(`PrismaInvestorRepository.listSummaries error: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }

  async findSummary(portfolioId: string, month: string): Promise<SummaryDto | null> {
    try {
      const row = await prisma.monthlySummary.findUnique({
        where: { portfolioId_month: { portfolioId, month } },
      });
      return row ? summaryDto(row) : null;
    } catch (err) {
      logger.error(`PrismaInvestorRepository.findSummary error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  async findStatement(
    portfolioId: string,
    month: string,
  ): Promise<{ summary: SummaryDto; lines: StatementLineDto[] } | null> {
    try {
      const [summary, statement] = await Promise.all([
        prisma.monthlySummary.findUnique({ where: { portfolioId_month: { portfolioId, month } } }),
        prisma.statement.findUnique({
          where: { portfolioId_month: { portfolioId, month } },
          include: { lines: { orderBy: { lineNumber: "asc" } } },
        }),
      ]);
      if (!summary || !statement) return null;
      return { summary: summaryDto(summary), lines: statement.lines.map(lineDto) };
    } catch (err) {
      logger.error(`PrismaInvestorRepository.findStatement error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  async listFeeLines(portfolioId: string, months: string[]): Promise<StatementLineDto[]> {
    return this.listEffectLines(portfolioId, months, "fee");
  }

  async listEffectLines(
    portfolioId: string,
    months: string[],
    kind: "asset_effect" | "fx_effect" | "interaction" | "fee",
  ): Promise<StatementLineDto[]> {
    if (months.length === 0) return [];
    try {
      const rows = await prisma.statementLine.findMany({
        where: {
          kind,
          statement: { portfolioId, month: { in: months } },
        },
        orderBy: [{ statement: { month: "asc" } }, { lineNumber: "asc" }],
      });
      return rows.map(lineDto);
    } catch (err) {
      logger.error(`PrismaInvestorRepository.listEffectLines error: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }
}
