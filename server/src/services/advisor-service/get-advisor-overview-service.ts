import { Decimal } from "@/domain/attribution/decimal";
import { logger } from "@/logger";
import type { AdvisorOverviewResponse, DemoContext, RankingRow } from "@/types/domain/demo";
import type { IAdvisorRepository } from "@/types/repositories/advisor-repository";

const MONTH_RE = /^\d{4}-\d{2}$/;

export class GetAdvisorOverviewService {
  constructor(private readonly advisorRepository: IAdvisorRepository) {}

  async execute(context: DemoContext, requestedMonth?: string): Promise<AdvisorOverviewResponse> {
    try {
      logger.info(`GetAdvisorOverviewService: starting for ${context.demoKey}`);
      const month = requestedMonth && MONTH_RE.test(requestedMonth) ? requestedMonth : "2026-12";
      const clients = await this.advisorRepository.listClients(
        {
          organizationId: context.organizationId,
          advisorId: context.role === "advisor" ? context.advisorId : undefined,
          agencyId: context.role === "advisor" ? context.agencyId : undefined,
        },
        month,
      );

      let closing = new Decimal(0);
      let result = new Decimal(0);
      let contributions = new Decimal(0);
      let redemptions = new Decimal(0);
      let fees = new Decimal(0);
      let negativeMonths = 0;

      for (const client of clients) {
        closing = closing.plus(client.closingBrl);
        result = result.plus(client.resultBrl);
        contributions = contributions.plus(client.contributionsBrl);
        redemptions = redemptions.plus(client.redemptionsBrl);
        fees = fees.plus(client.feesBrl);
        if (Number(client.resultBrl) < 0) negativeMonths += 1;
      }

      let agencyRanking = await this.advisorRepository.listAgencyRanking(context.organizationId, month);
      let advisorRanking = await this.advisorRepository.listAdvisorRanking(context.organizationId, month);

      if (context.role === "advisor") {
        agencyRanking = agencyRanking.filter((row: RankingRow) => row.id === context.agencyId);
        advisorRanking = advisorRanking.filter((row: RankingRow) => row.id === context.advisorId);
      }

      logger.info(`GetAdvisorOverviewService: completed for ${context.demoKey}`);
      return {
        profile: context,
        month,
        clients,
        totals: {
          clients: clients.length,
          closingBrl: closing.toFixed(2),
          resultBrl: result.toFixed(2),
          contributionsBrl: contributions.toFixed(2),
          redemptionsBrl: redemptions.toFixed(2),
          feesBrl: fees.toFixed(2),
          negativeMonths,
        },
        agencyRanking,
        advisorRanking,
      };
    } catch (err) {
      logger.error(`GetAdvisorOverviewService error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
