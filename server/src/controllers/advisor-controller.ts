import { Request, Response } from "express";
import { parseLocale } from "@/i18n/labels";
import type { GetAdvisorOverviewService } from "@/services/advisor-service/get-advisor-overview-service";
import type { GetAuditService } from "@/services/audit-service/get-audit-service";

export class AdvisorController {
  constructor(private readonly advisorOverviewService: GetAdvisorOverviewService) {}

  async overview(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const month = typeof req.query.month === "string" ? req.query.month : undefined;
      const overview = await this.advisorOverviewService.execute(req.demo, month);
      return res.json(overview);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Overview error" });
    }
  }
}

export class AuditController {
  constructor(private readonly auditService: GetAuditService) {}

  async reconciliation(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const locale = parseLocale(req.query.lang);
      const report = await this.auditService.execute(req.demo.organizationId, locale);
      return res.json(report);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Audit error" });
    }
  }
}
