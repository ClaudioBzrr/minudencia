import { logger } from "@/logger";
import { localizePortfolio, localizeSummary, type Locale } from "@/i18n/labels";
import type { DashboardResponse, MonthPoint } from "@/types/domain/demo";
import type { IInvestorRepository } from "@/types/repositories/investor-repository";
import type { DemoContext } from "@/types/domain/demo";

const MONTH_RE = /^\d{4}-\d{2}$/;

export class GetDashboardService {
  constructor(private readonly investorRepository: IInvestorRepository) {}

  async execute(
    context: DemoContext,
    requestedMonth?: string,
    locale: Locale = "pt",
  ): Promise<DashboardResponse> {
    try {
      logger.info(`GetDashboardService: starting for ${context.demoKey}`);
      const portfolio = await this.investorRepository.findInvestorPortfolio(context.userId);
      if (!portfolio) throw new Error("Carteira não encontrada para este perfil.");

      const summaries = await this.investorRepository.listSummaries(portfolio.id);
      if (summaries.length === 0) throw new Error("Não há extratos para esta carteira.");

      const month =
        requestedMonth && MONTH_RE.test(requestedMonth)
          ? summaries.some((summary) => summary.month === requestedMonth)
            ? requestedMonth
            : summaries[summaries.length - 1].month
          : summaries[summaries.length - 1].month;

      const summary = summaries.find((item) => item.month === month);
      if (!summary) throw new Error("Mês não encontrado.");

      const months: MonthPoint[] = summaries.map((item) => ({
        month: item.month,
        closingBrl: item.closingBrl,
        changeBrl: item.changeBrl,
        resultBrl: item.resultBrl,
        returnPct: item.returnPct,
        reconciled: item.reconciled,
      }));

      logger.info(`GetDashboardService: completed for ${context.demoKey} at ${month}`);
      return {
        profile: context,
        month,
        months,
        summary: localizeSummary(summary, locale),
        portfolio: localizePortfolio(
          {
            id: portfolio.id,
            label: portfolio.label,
            fundName: portfolio.fundName,
            riskProfile: portfolio.riskProfile,
            advisorName: portfolio.advisorName,
            agencyName: portfolio.agencyName,
          },
          locale,
        ),
      };
    } catch (err) {
      logger.error(`GetDashboardService error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
