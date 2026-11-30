import { logger } from "@/logger";
import { localizeLine, localizePortfolio, localizeSummary, type Locale } from "@/i18n/labels";
import type { DemoContext, StatementResponse } from "@/types/domain/demo";
import type { IInvestorRepository } from "@/types/repositories/investor-repository";

const MONTH_RE = /^\d{4}-\d{2}$/;

export class GetStatementService {
  constructor(private readonly investorRepository: IInvestorRepository) {}

  async execute(
    context: DemoContext,
    requestedMonth?: string,
    locale: Locale = "pt",
  ): Promise<StatementResponse> {
    try {
      logger.info(`GetStatementService: starting for ${context.demoKey}`);
      const portfolio = await this.investorRepository.findInvestorPortfolio(context.userId);
      if (!portfolio) throw new Error("Carteira não encontrada para este perfil.");

      const months = await this.investorRepository.listSummaries(portfolio.id);
      if (months.length === 0) throw new Error("Não há extratos para esta carteira.");

      const month =
        requestedMonth && MONTH_RE.test(requestedMonth)
          ? months.some((summary) => summary.month === requestedMonth)
            ? requestedMonth
            : months[months.length - 1].month
          : months[months.length - 1].month;

      const statement = await this.investorRepository.findStatement(portfolio.id, month);
      if (!statement) throw new Error("Extrato não encontrado.");

      logger.info(`GetStatementService: completed for ${context.demoKey} at ${month}`);
      return {
        profile: context,
        month,
        summary: localizeSummary(statement.summary, locale),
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
        lines: statement.lines.map((line) => localizeLine(line, locale)),
      };
    } catch (err) {
      logger.error(`GetStatementService error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
