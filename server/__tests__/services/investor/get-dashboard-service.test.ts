import { GetDashboardService } from "@/services/investor-service/get-dashboard-service";
import type { DemoContext, SummaryDto } from "@/types/domain/demo";

jest.mock("@/logger", () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const context: DemoContext = {
  userId: "user-1",
  email: "marina@demo.local",
  organizationId: "org-1",
  organizationName: "Glina Demo",
  role: "investor",
  demoKey: "marina",
  displayName: "Marina Costa",
  investorId: "investor-1",
};

function summary(month: string, result = "100.00"): SummaryDto {
  return {
    month,
    openingBrl: "1000.00",
    closingBrl: "1100.00",
    openingUsd: "200.00",
    closingUsd: "220.00",
    openingUnits: "20.000000",
    closingUnits: "22.000000",
    openingNavUsd: "10.000000",
    closingNavUsd: "10.000000",
    openingFxRate: "5.000000",
    closingFxRate: "5.000000",
    contributionsBrl: "0.00",
    redemptionsBrl: "0.00",
    feesBrl: "0.00",
    assetEffectBrl: "100.00",
    fxEffectBrl: "0.00",
    interactionBrl: "0.00",
    resultBrl: result,
    changeBrl: result,
    returnPct: "10.0000",
    reconciled: true,
    checksum: "a".repeat(64),
    narrative: `Resumo de ${month}`,
  };
}

describe("GetDashboardService", () => {
  it("returns the requested month and the 12-month series", async () => {
    const repo = {
      findInvestorPortfolio: jest.fn().mockResolvedValue({
        id: "portfolio-1",
        label: "Carteira principal",
        fundName: "Estrutura Global USD",
        riskProfile: "moderado",
        advisorName: "Ana Ribeiro",
        agencyName: "Aurora",
        investorId: "investor-1",
        displayName: "Marina Costa",
      }),
      listSummaries: jest.fn().mockResolvedValue([summary("2026-01"), summary("2026-02")]),
    } as never;
    const service = new GetDashboardService(repo);
    const result = await service.execute(context, "2026-01");
    expect(result.month).toBe("2026-01");
    expect(result.months).toHaveLength(2);
    expect(result.portfolio.advisorName).toBe("Ana Ribeiro");
  });

  it("falls back to the latest month when the requested one does not exist", async () => {
    const repo = {
      findInvestorPortfolio: jest.fn().mockResolvedValue({
        id: "portfolio-1",
        label: "Carteira principal",
        fundName: "Estrutura Global USD",
        riskProfile: "moderado",
        advisorName: "Ana Ribeiro",
        agencyName: "Aurora",
        investorId: "investor-1",
        displayName: "Marina Costa",
      }),
      listSummaries: jest.fn().mockResolvedValue([summary("2026-01"), summary("2026-02")]),
    } as never;
    const service = new GetDashboardService(repo);
    const result = await service.execute(context, "2026-12");
    expect(result.month).toBe("2026-02");
  });

  it("fails when the user has no portfolio", async () => {
    const repo = { findInvestorPortfolio: jest.fn().mockResolvedValue(null) } as never;
    const service = new GetDashboardService(repo);
    await expect(service.execute(context)).rejects.toThrow("Carteira não encontrada");
  });
});
