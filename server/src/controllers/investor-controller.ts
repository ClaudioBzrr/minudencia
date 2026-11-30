import { Request, Response } from "express";
import { renderStatementPdf } from "@/domain/statement/pdf";
import { parseLocale } from "@/i18n/labels";
import type { GetDashboardService } from "@/services/investor-service/get-dashboard-service";
import type { GetStatementService } from "@/services/investor-service/get-statement-service";

export class InvestorController {
  constructor(
    private readonly dashboardService: GetDashboardService,
    private readonly statementService: GetStatementService,
  ) {}

  async dashboard(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const month = typeof req.query.month === "string" ? req.query.month : undefined;
      const locale = parseLocale(req.query.lang);
      const dashboard = await this.dashboardService.execute(req.demo, month, locale);
      return res.json(dashboard);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Dashboard error" });
    }
  }

  async statement(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const locale = parseLocale(req.query.lang);
      const statement = await this.statementService.execute(req.demo, String(req.params.month), locale);
      return res.json(statement);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Statement error" });
    }
  }

  async statementPdf(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const locale = parseLocale(req.query.lang);
      const statement = await this.statementService.execute(req.demo, String(req.params.month), locale);
      const pdf = await renderStatementPdf(statement, locale);
      const filename = locale === "en" ? `statement-${statement.month}.pdf` : `extrato-${statement.month}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.send(pdf);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "PDF error" });
    }
  }
}
