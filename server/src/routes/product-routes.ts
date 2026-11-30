import { Router } from "express";
import { assistantRateLimit, demoContext, demoReadOnly } from "@/common/demo-middleware";
import { AdvisorController, AuditController } from "@/controllers/advisor-controller";
import { AssistantController } from "@/controllers/assistant-controller";
import { DemoController } from "@/controllers/demo-controller";
import { InvestorController } from "@/controllers/investor-controller";
import {
  advisorRepository,
  demoRepository,
  investorRepository,
  reconciliationRepository,
} from "@/repositories";
import { AskAssistantService } from "@/services/assistant-service/ask-assistant-service";
import { GetAdvisorOverviewService } from "@/services/advisor-service/get-advisor-overview-service";
import { GetAuditService } from "@/services/audit-service/get-audit-service";
import { DemoSessionService } from "@/services/demo-session-service/demo-session-service";
import { GetDashboardService } from "@/services/investor-service/get-dashboard-service";
import { GetStatementService } from "@/services/investor-service/get-statement-service";

const router = Router();

const demoSessionService = new DemoSessionService(demoRepository);
const dashboardService = new GetDashboardService(investorRepository);
const statementService = new GetStatementService(investorRepository);
const assistantService = new AskAssistantService(investorRepository, advisorRepository);
const advisorOverviewService = new GetAdvisorOverviewService(advisorRepository);
const auditService = new GetAuditService(reconciliationRepository);

const demoController = new DemoController(demoSessionService);
const investorController = new InvestorController(dashboardService, statementService);
const assistantController = new AssistantController(assistantService);
const advisorController = new AdvisorController(advisorOverviewService);
const auditController = new AuditController(auditService);

router.use(demoContext);

router.get("/demo/me", demoController.me.bind(demoController));
router.post("/assistant", assistantRateLimit, assistantController.ask.bind(assistantController));

router.use(demoReadOnly);

router.get("/dashboard", investorController.dashboard.bind(investorController));
router.get("/statements/:month", investorController.statement.bind(investorController));
router.get("/statements/:month/pdf", investorController.statementPdf.bind(investorController));
router.get("/advisor/overview", advisorController.overview.bind(advisorController));
router.get("/audit/reconciliation", auditController.reconciliation.bind(auditController));

export default router;
