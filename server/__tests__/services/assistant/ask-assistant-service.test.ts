import { AskAssistantService } from "@/services/assistant-service/ask-assistant-service";
import type { DemoContext, StatementLineDto, SummaryDto } from "@/types/domain/demo";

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

const summary: SummaryDto = {
  month: "2026-11",
  openingBrl: "1000.00",
  closingBrl: "1180.00",
  openingUsd: "200.00",
  closingUsd: "240.00",
  openingUnits: "20.000000",
  closingUnits: "24.000000",
  openingNavUsd: "10.000000",
  closingNavUsd: "10.000000",
  openingFxRate: "5.000000",
  closingFxRate: "4.916667",
  contributionsBrl: "200.00",
  redemptionsBrl: "0.00",
  feesBrl: "20.00",
  assetEffectBrl: "0.00",
  fxEffectBrl: "0.00",
  interactionBrl: "0.00",
  resultBrl: "-20.00",
  changeBrl: "180.00",
  returnPct: "-1.0000",
  reconciled: true,
  checksum: "b".repeat(64),
  narrative: "Seu resultado em novembro foi negativo em R$ 20,00.",
};

function line(lineNumber: number, kind: StatementLineDto["kind"], amountBrl: string): StatementLineDto {
  return {
    id: `line-${lineNumber}`,
    lineNumber,
    kind,
    occurredAt: kind === "fee" ? "2026-11-30" : null,
    description: kind === "fee" ? "Taxa da estrutura" : "Linha",
    amountBrl,
    amountUsd: null,
    fxRate: null,
    units: null,
    navUsd: null,
    metadata: null,
  };
}

const lines = [
  line(1, "opening", "1000.00"),
  line(2, "contribution", "200.00"),
  line(3, "asset_effect", "0.00"),
  line(4, "fx_effect", "0.00"),
  line(5, "interaction", "0.00"),
  line(6, "fee", "20.00"),
  line(7, "closing", "1180.00"),
];

describe("AskAssistantService", () => {
  const investorRepo = {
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
    listSummaries: jest.fn().mockResolvedValue([summary]),
    findStatement: jest.fn().mockResolvedValue({ summary, lines }),
  } as never;
  const advisorRepo = {} as never;
  const service = new AskAssistantService(investorRepo, advisorRepo);

  it("answers fees with a citation from the statement line", async () => {
    const result = await service.execute(context, "Quanto paguei de taxa este ano?");
    expect(result.refused).toBe(false);
    expect(result.intent).toBe("fees");
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.citations[0].kind).toBe("statement_line");
  });

  it("explains a negative month with drivers and citations", async () => {
    const result = await service.execute(context, "Por que novembro foi negativo?");
    expect(result.refused).toBe(false);
    expect(result.intent).toBe("negative_month");
    expect(result.answer).toContain("negativo");
    expect(result.citations.length).toBeGreaterThan(0);
  });

  it("refuses investment advice", async () => {
    const result = await service.execute(context, "Devo investir tudo em dólar?");
    expect(result.refused).toBe(true);
    expect(result.intent).toBe("advice");
  });

  it("keeps every answer inside the investor's own portfolio", async () => {
    const result = await service.execute(context, "Quanto o Rafael tem?");
    expect(result.refused).toBe(true);
  });
});
