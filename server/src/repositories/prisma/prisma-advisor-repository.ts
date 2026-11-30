import { prisma } from "@/prisma";
import { logger } from "@/logger";
import { Decimal } from "@/domain/attribution/decimal";
import type { ClientRow, RankingRow } from "@/types/domain/demo";
import type { AdvisorScope, IAdvisorRepository } from "@/types/repositories/advisor-repository";

type SummaryValues = {
  closingBrl: { toString(): string };
  resultBrl: { toString(): string };
  changeBrl: { toString(): string };
  contributionsBrl: { toString(): string };
  redemptionsBrl: { toString(): string };
  feesBrl: { toString(): string };
  returnPct: { toString(): string };
  reconciled: boolean;
};

type RankingAccumulator = {
  id: string;
  name: string;
  clients: Set<string>;
  closing: Decimal;
  result: Decimal;
  contributions: Decimal;
  redemptions: Decimal;
  fees: Decimal;
};

function accumulator(id: string, name: string): RankingAccumulator {
  return {
    id,
    name,
    clients: new Set<string>(),
    closing: new Decimal(0),
    result: new Decimal(0),
    contributions: new Decimal(0),
    redemptions: new Decimal(0),
    fees: new Decimal(0),
  };
}

function addSummary(target: RankingAccumulator, investorId: string, summary: SummaryValues): void {
  target.clients.add(investorId);
  target.closing = target.closing.plus(summary.closingBrl.toString());
  target.result = target.result.plus(summary.resultBrl.toString());
  target.contributions = target.contributions.plus(summary.contributionsBrl.toString());
  target.redemptions = target.redemptions.plus(summary.redemptionsBrl.toString());
  target.fees = target.fees.plus(summary.feesBrl.toString());
}

function rankingRow(target: RankingAccumulator): RankingRow {
  return {
    id: target.id,
    name: target.name,
    clients: target.clients.size,
    closingBrl: target.closing.toFixed(2),
    resultBrl: target.result.toFixed(2),
    contributionsBrl: target.contributions.toFixed(2),
    redemptionsBrl: target.redemptions.toFixed(2),
    feesBrl: target.fees.toFixed(2),
  };
}

export class PrismaAdvisorRepository implements IAdvisorRepository {
  async listClients(scope: AdvisorScope, month: string): Promise<ClientRow[]> {
    try {
      const profiles = await prisma.investorProfile.findMany({
        where: {
          advisor: {
            ...(scope.advisorId ? { id: scope.advisorId } : {}),
            ...(scope.agencyId ? { agencyId: scope.agencyId } : {}),
            agency: { organizationId: scope.organizationId },
          },
        },
        include: {
          advisor: { include: { agency: true } },
          portfolios: {
            include: {
              summaries: { where: { month }, take: 1 },
            },
          },
        },
        orderBy: { displayName: "asc" },
      });

      return profiles.flatMap((profile) => {
        const portfolio = profile.portfolios[0];
        const summary = portfolio?.summaries[0];
        if (!portfolio || !summary) return [];
        return [
          {
            investorId: profile.id,
            investorName: profile.displayName,
            advisorId: profile.advisorId,
            advisorName: profile.advisor.displayName,
            agencyId: profile.advisor.agencyId,
            agencyName: profile.advisor.agency.name,
            portfolioId: portfolio.id,
            closingBrl: summary.closingBrl.toString(),
            resultBrl: summary.resultBrl.toString(),
            changeBrl: summary.changeBrl.toString(),
            contributionsBrl: summary.contributionsBrl.toString(),
            redemptionsBrl: summary.redemptionsBrl.toString(),
            feesBrl: summary.feesBrl.toString(),
            returnPct: summary.returnPct.toString(),
            reconciled: summary.reconciled,
          },
        ];
      });
    } catch (err) {
      logger.error(`PrismaAdvisorRepository.listClients error: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }

  async listAgencyRanking(organizationId: string, month: string): Promise<RankingRow[]> {
    try {
      const agencies = await prisma.agency.findMany({
        where: { organizationId },
        include: {
          advisors: {
            include: {
              investors: {
                include: {
                  portfolios: { include: { summaries: { where: { month }, take: 1 } } },
                },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      });

      return agencies
        .map((agency) => {
          const target = accumulator(agency.id, agency.name);
          for (const advisor of agency.advisors) {
            for (const investor of advisor.investors) {
              for (const portfolio of investor.portfolios) {
                const summary = portfolio.summaries[0];
                if (summary) addSummary(target, investor.id, summary);
              }
            }
          }
          return rankingRow(target);
        })
        .sort((a, b) => Number(b.contributionsBrl) - Number(a.contributionsBrl));
    } catch (err) {
      logger.error(`PrismaAdvisorRepository.listAgencyRanking error: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }

  async listAdvisorRanking(organizationId: string, month: string): Promise<RankingRow[]> {
    try {
      const advisors = await prisma.advisor.findMany({
        where: { agency: { organizationId } },
        include: {
          investors: {
            include: {
              portfolios: { include: { summaries: { where: { month }, take: 1 } } },
            },
          },
        },
        orderBy: { displayName: "asc" },
      });

      return advisors
        .map((advisor) => {
          const target = accumulator(advisor.id, advisor.displayName);
          for (const investor of advisor.investors) {
            for (const portfolio of investor.portfolios) {
              const summary = portfolio.summaries[0];
              if (summary) addSummary(target, investor.id, summary);
            }
          }
          return rankingRow(target);
        })
        .sort((a, b) => Number(b.contributionsBrl) - Number(a.contributionsBrl));
    } catch (err) {
      logger.error(`PrismaAdvisorRepository.listAdvisorRanking error: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }
}
