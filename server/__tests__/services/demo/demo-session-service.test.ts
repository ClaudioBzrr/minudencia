import { DemoSessionService } from "@/services/demo-session-service/demo-session-service";

jest.mock("@/logger", () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

describe("DemoSessionService", () => {
  it("lists the six demo profiles", () => {
    const repo = {} as never;
    const service = new DemoSessionService(repo);
    const profiles = service.listProfiles();
    expect(profiles).toHaveLength(6);
    expect(profiles.map((profile) => profile.key)).toEqual(
      expect.arrayContaining(["marina", "rafael", "lucia", "ana", "bruno", "carla"]),
    );
  });

  it("creates a session for a seeded demo user", async () => {
    const repo = {
      findUserByEmail: jest.fn().mockResolvedValue({ id: "user-1", email: "marina@demo.local", name: "Marina", active: true }),
    } as never;
    const service = new DemoSessionService(repo);
    const session = await service.createSession("marina");
    expect(session.profile.role).toBe("investor");
    expect(session.token.split(".")).toHaveLength(3);
  });

  it("rejects an unknown profile", async () => {
    const service = new DemoSessionService({} as never);
    await expect(service.createSession("admin")).rejects.toThrow("Perfil de demonstração inválido.");
  });

  it("adds the demo key to the resolved context", async () => {
    const repo = {
      findContext: jest.fn().mockResolvedValue({
        userId: "user-1",
        email: "marina@demo.local",
        organizationId: "org-1",
        organizationName: "Glina Demo",
        role: "investor",
        displayName: "Marina Costa",
        investorId: "investor-1",
        advisorId: "advisor-1",
        agencyId: "agency-1",
        agencyName: "Aurora",
        advisorName: "Ana",
      }),
    } as never;
    const service = new DemoSessionService(repo);
    const context = await service.getContext("user-1");
    expect(context?.demoKey).toBe("marina");
    expect(context?.role).toBe("investor");
  });
});
