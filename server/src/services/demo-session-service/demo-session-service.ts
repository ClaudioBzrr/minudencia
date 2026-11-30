import { randomUUID } from "node:crypto";
import { logger } from "@/logger";
import { signAccessToken } from "@/lib/jwt";
import { DEMO_PROFILES, DEMO_PROFILE_LIST, demoProfileByEmail } from "@/domain/demo/profiles";
import type { DemoContext, DemoProfile, DemoProfileKey } from "@/types/domain/demo";
import type { IDemoRepository } from "@/types/repositories/demo-repository";

export class DemoSessionService {
  constructor(private readonly demoRepository: IDemoRepository) {}

  listProfiles(): DemoProfile[] {
    return DEMO_PROFILE_LIST;
  }

  async createSession(profileKey: string): Promise<{ token: string; profile: DemoProfile }> {
    try {
      logger.info(`DemoSessionService.createSession: starting for ${profileKey}`);
      const profile = DEMO_PROFILES[profileKey as DemoProfileKey];
      if (!profile) throw new Error("Perfil de demonstração inválido.");

      const user = await this.demoRepository.findUserByEmail(profile.email);
      if (!user || !user.active) throw new Error("Perfil de demonstração indisponível.");

      const token = signAccessToken(user.id, `demo-${randomUUID()}`);
      const { email: _email, ...publicProfile } = profile;
      logger.info(`DemoSessionService.createSession: completed for ${profileKey}`);
      return { token, profile: publicProfile };
    } catch (err) {
      logger.error(`DemoSessionService.createSession error: ${err instanceof Error ? err.message : err}`);
      throw err;
    }
  }

  async getContext(userId: string): Promise<DemoContext | null> {
    try {
      const context = await this.demoRepository.findContext(userId);
      if (!context) return null;
      const profile = demoProfileByEmail(context.email);
      return { ...context, demoKey: profile?.key ?? "demo" };
    } catch (err) {
      logger.error(`DemoSessionService.getContext error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }
}
