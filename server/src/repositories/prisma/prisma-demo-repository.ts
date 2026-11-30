import { prisma } from "@/prisma";
import { logger } from "@/logger";
import type { DemoContextRecord, DemoUserRecord, IDemoRepository } from "@/types/repositories/demo-repository";

export class PrismaDemoRepository implements IDemoRepository {
  async findUserByEmail(email: string): Promise<DemoUserRecord | null> {
    try {
      return await prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true, name: true, active: true },
      });
    } catch (err) {
      logger.error(`PrismaDemoRepository.findUserByEmail error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  async findContext(userId: string): Promise<DemoContextRecord | null> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          active: true,
          memberships: {
            take: 1,
            select: {
              organizationId: true,
              role: true,
              organization: { select: { id: true, name: true } },
            },
          },
          advisor: {
            select: {
              id: true,
              displayName: true,
              agencyId: true,
              agency: { select: { id: true, name: true } },
            },
          },
          investorProfile: {
            select: {
              id: true,
              displayName: true,
              advisorId: true,
              advisor: {
                select: {
                  displayName: true,
                  agencyId: true,
                  agency: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      });

      if (!user || !user.active) return null;
      const membership = user.memberships[0];
      if (!membership) return null;

      const organizationId = membership.organization.id;
      const organizationName = membership.organization.name;

      if (user.investorProfile) {
        return {
          userId: user.id,
          email: user.email,
          organizationId,
          organizationName,
          role: "investor",
          displayName: user.investorProfile.displayName,
          investorId: user.investorProfile.id,
          advisorId: user.investorProfile.advisorId,
          agencyId: user.investorProfile.advisor.agencyId,
          agencyName: user.investorProfile.advisor.agency.name,
          advisorName: user.investorProfile.advisor.displayName,
        };
      }

      if (user.advisor) {
        return {
          userId: user.id,
          email: user.email,
          organizationId,
          organizationName,
          role: "advisor",
          displayName: user.advisor.displayName,
          advisorId: user.advisor.id,
          agencyId: user.advisor.agencyId,
          agencyName: user.advisor.agency.name,
        };
      }

      if (membership.role === "owner" || membership.role === "admin") {
        return {
          userId: user.id,
          email: user.email,
          organizationId,
          organizationName,
          role: "manager",
          displayName: user.name ?? user.email,
        };
      }

      return null;
    } catch (err) {
      logger.error(`PrismaDemoRepository.findContext error: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }
}
