import { Router } from "express";
import { DemoController } from "@/controllers/demo-controller";
import { demoEnterRateLimit } from "@/common/demo-middleware";
import { DemoSessionService } from "@/services/demo-session-service/demo-session-service";
import { demoRepository } from "@/repositories";

const router = Router();
const demoSessionService = new DemoSessionService(demoRepository);
const demoController = new DemoController(demoSessionService);

router.get("/health", (_req, res) => res.json({ status: "ok" }));
router.get("/api/demo/profiles", demoController.profiles.bind(demoController));
router.post("/api/demo/enter", demoEnterRateLimit, demoController.enter.bind(demoController));
router.post("/api/demo/logout", demoController.logout.bind(demoController));

export default router;
