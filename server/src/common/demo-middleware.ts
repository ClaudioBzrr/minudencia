import { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { demoRepository } from "@/repositories";
import { DemoSessionService } from "@/services/demo-session-service/demo-session-service";
import type { DemoContext } from "@/types/domain/demo";

declare global {
  namespace Express {
    interface Request {
      demo?: DemoContext;
    }
  }
}

const demoSessionService = new DemoSessionService(demoRepository);

export async function demoContext(req: Request, res: Response, next: NextFunction) {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: "Unauthorized" });
  const context = await demoSessionService.getContext(userId);
  if (!context) return res.status(403).json({ message: "Demo profile unavailable" });
  req.demo = context;
  return next();
}

export function requireDemoRole(...roles: DemoContext["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.demo || !roles.includes(req.demo.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
}

/** The demo is read-only: the only POST is the assistant, mounted before this guard. */
export function demoReadOnly(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  return res.status(405).json({ message: "Demo is read-only" });
}

export const demoEnterRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many demo entries" },
});

export const assistantRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many assistant questions" },
});
