import { Request, Response } from "express";
import { accessCookieMaxAge } from "@/lib/jwt";
import { env } from "@/env";
import type { DemoSessionService } from "@/services/demo-session-service/demo-session-service";

export class DemoController {
  constructor(private readonly demoSessionService: DemoSessionService) {}

  async profiles(_req: Request, res: Response) {
    return res.json({ profiles: this.demoSessionService.listProfiles() });
  }

  async enter(req: Request, res: Response) {
    try {
      if (env.DEMO_MODE !== "true") return res.status(404).json({ message: "Demo disabled" });
      const profileKey = typeof req.body?.profileKey === "string" ? req.body.profileKey : "";
      if (!profileKey) return res.status(400).json({ message: "profileKey is required" });

      const session = await this.demoSessionService.createSession(profileKey);
      res.cookie("accessToken", session.token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: accessCookieMaxAge(),
        path: "/",
        ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
      });
      return res.json({ profile: session.profile });
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Demo entry failed" });
    }
  }

  async me(req: Request, res: Response) {
    if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
    return res.json({ profile: req.demo, profiles: this.demoSessionService.listProfiles() });
  }

  async logout(_req: Request, res: Response) {
    res.clearCookie("accessToken", { path: "/" });
    return res.json({ ok: true });
  }
}
