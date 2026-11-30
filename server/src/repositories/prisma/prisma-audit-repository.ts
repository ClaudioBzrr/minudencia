import { prisma } from "@/prisma";
import { logger } from "@/logger";
import type { AuditPortfolioRow, AuditResponse } from "@/types/domain/demo";
import type { IAuditRepository } from "@/types/repositories/audit-repository";

const FORMULAS = {
  identity:
    "fechamento = abertura + aportes − resgates − taxas + efeito do ativo + efeito do câmbio + interação",
  asset: "unidades × câmbio de entrada × (NAV de saída − NAV de entrada)",
  fx: "unidades × NAV de entrada × (câmbio de saída − câmbio de entrada)",
  interaction: "unidades × (NAV de saída − NAV de entrada) × (câmbio de saída − câmbio de entrada)",
  return: "resultado ÷ (abertura + fluxos ponderados pelo tempo) × 100",
};

export class PrismaAuditRepository implements IAuditRepository {
  async getAudit(organizationId: string): Promise<AuditResponse> {
    try {
      const rows = await prisma.monthlySummary.findMany({
        where: {
          portfolio: { investor: { advisor: { agency: { organizationId } } } },
        },
        select: {
          month: true,
          reconciled: true,
          checksum: true,
          portfolio: {
            select: {
              id: true,
              investor: {
                select: {
                  displayName: true,
                  advisor: {
                    select: { displayName: true, agency: { select: { name: true } } },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ portfolioId: "asc" }, { month: "asc" }],
      });

      const groups = new Map<
        string,
        {
          portfolioId: string;
          investorName: string;
          advisorName: string;
          agencyName: string;
          months: number;
          reconciled: number;
          failed: number;
          lastChecksum: string;
        }
      >();

      for (const row of rows) {
        const portfolioId = row.portfolio.id;
        const current =
          groups.get(portfolioId) ??
          {
            portfolioId,
            investorName: row.portfolio.investor.displayName,
            advisorName: row.portfolio.investor.advisor.displayName,
            agencyName: row.portfolio.investor.advisor.agency.name,
            months: 0,
            reconciled: 0,
            failed: 0,
            lastChecksum: "",
          };
        current.months += 1;
        if (row.reconciled) current.reconciled += 1;
        else current.failed += 1;
        current.lastChecksum = row.checksum;
        groups.set(portfolioId, current);
      }

      const portfolios: AuditPortfolioRow[] = [...groups.values()];
      const totals = portfolios.reduce(
        (acc, row) => ({
          portfolios: acc.portfolios + 1,
          months: acc.months + row.months,
          reconciled: acc.reconciled + row.reconciled,
          failed: acc.failed + row.failed,
        }),
        { portfolios: 0, months: 0, reconciled: 0, failed: 0 },
      );

      return { portfolios, totals, formulas: FORMULAS };
    } catch (err) {
      logger.error(`PrismaAuditRepository.getAudit error: ${err instanceof Error ? err.message : err}`);
      return {
        portfolios: [],
        totals: { portfolios: 0, months: 0, reconciled: 0, failed: 0 },
        formulas: FORMULAS,
      };
    }
  }
}
