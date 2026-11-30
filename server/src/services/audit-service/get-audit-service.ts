import { logger } from "@/logger";
import type { AuditResponse } from "@/types/domain/demo";
import type { IAuditRepository } from "@/types/repositories/audit-repository";

export class GetAuditService {
  constructor(private readonly auditRepository: IAuditRepository) {}

  async execute(organizationId: string): Promise<AuditResponse> {
    try {
      logger.info("GetAuditService: starting");
      const report = await this.auditRepository.getAudit(organizationId);
      logger.info(`GetAuditService: completed (${report.totals.reconciled}/${report.totals.months})`);
      return report;
    } catch (err) {
      logger.error(`GetAuditService error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }
}
