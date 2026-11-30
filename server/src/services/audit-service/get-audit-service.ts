import { logger } from "@/logger";
import { localizeFormulas, type Locale } from "@/i18n/labels";
import type { AuditResponse } from "@/types/domain/demo";
import type { IAuditRepository } from "@/types/repositories/audit-repository";

export class GetAuditService {
  constructor(private readonly auditRepository: IAuditRepository) {}

  async execute(organizationId: string, locale: Locale = "pt"): Promise<AuditResponse> {
    try {
      logger.info("GetAuditService: starting");
      const report = await this.auditRepository.getAudit(organizationId);
      logger.info(`GetAuditService: completed (${report.totals.reconciled}/${report.totals.months})`);
      return { ...report, formulas: localizeFormulas(report.formulas, locale) };
    } catch (err) {
      logger.error(`GetAuditService error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
