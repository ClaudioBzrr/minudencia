import { buildMonthAttribution } from "@/domain/attribution";
import type { LedgerEntryInput, MonthAttributionInput } from "@/domain/attribution";

function flow(
  type: LedgerEntryInput["type"],
  date: string,
  units: string,
  nav: string,
  fx: string,
): LedgerEntryInput {
  const value = Number(units) * Number(nav) * Number(fx);
  return {
    id: `${type}-${date}`,
    type,
    date,
    units,
    nav,
    fx,
    amountBrl: value.toFixed(2),
    description: type === "contribution" ? "Aporte" : type === "redemption" ? "Resgate" : "Taxa",
  };
}

function base(entries: LedgerEntryInput[] = []): MonthAttributionInput {
  return {
    month: "2026-11",
    opening: { units: "1000", nav: "10", fx: "5" },
    closing: { nav: "10.2", fx: "4.85" },
    entries,
  };
}

function expectIdentity(result: ReturnType<typeof buildMonthAttribution>) {
  const left = Number(result.openingBrl) + Number(result.contributionsBrl) - Number(result.redemptionsBrl) - Number(result.feesBrl) +
    Number(result.assetEffectBrl) + Number(result.fxEffectBrl) + Number(result.interactionBrl);
  expect(left).toBeCloseTo(Number(result.closingBrl), 2);
  expect(Number(result.resultBrl)).toBeCloseTo(
    Number(result.assetEffectBrl) + Number(result.fxEffectBrl) + Number(result.interactionBrl) - Number(result.feesBrl),
    2,
  );
  expect(Number(result.changeBrl)).toBeCloseTo(Number(result.closingBrl) - Number(result.openingBrl), 2);
  expect(result.reconciled).toBe(true);
}

describe("buildMonthAttribution", () => {
  it("separates asset, FX and interaction for a month with no flows", () => {
    const result = buildMonthAttribution(base());

    expect(result.openingBrl).toBe("50000.00");
    expect(result.closingBrl).toBe("49470.00");
    expect(result.assetEffectBrl).toBe("1000.00");
    expect(result.fxEffectBrl).toBe("-1500.00");
    expect(result.interactionBrl).toBe("-30.00");
    expect(result.resultBrl).toBe("-530.00");
    expect(result.changeBrl).toBe("-530.00");
    expect(result.lines.at(-1)).toMatchObject({ kind: "closing", amountBrl: "49470.00" });
    expectIdentity(result);
  });

  it("keeps a mid-month contribution as a flow, not as return", () => {
    const result = buildMonthAttribution(base([flow("contribution", "2026-11-15", "100", "10.1", "5.05")]));

    expect(result.contributionsBrl).toBe("5100.50");
    expect(result.closingUnits).toBe("1100.000000");
    expect(result.closingBrl).toBe("54417.00");
    expect(Number(result.resultBrl)).toBeCloseTo(Number(result.changeBrl) - Number(result.contributionsBrl), 2);
    expect(result.narrative).toContain("aportou");
    expectIdentity(result);
  });

  it("applies FIFO on a partial redemption and includes the realized gain", () => {
    const result = buildMonthAttribution(base([flow("redemption", "2026-11-10", "100", "10.5", "5.1")]));

    expect(result.redemptionsBrl).toBe("5355.00");
    expect(result.closingUnits).toBe("900.000000");
    expect(result.closingBrl).toBe("44523.00");
    expectIdentity(result);
  });

  it("treats fees as a unit disposal and a separate cost", () => {
    const result = buildMonthAttribution(base([flow("fee", "2026-11-30", "10", "10.2", "4.85")]));

    expect(result.feesBrl).toBe("494.70");
    expect(result.closingUnits).toBe("990.000000");
    expect(result.closingBrl).toBe("48975.30");
    expectIdentity(result);
  });

  it("handles a full redemption to zero units", () => {
    const result = buildMonthAttribution(base([flow("redemption", "2026-11-12", "1000", "10.5", "5.2")]));

    expect(result.closingUnits).toBe("0.000000");
    expect(result.closingBrl).toBe("0.00");
    expect(result.closingUsd).toBe("0.00");
    expectIdentity(result);
  });

  it("supports a negative result even when there is a contribution", () => {
    const result = buildMonthAttribution(
      base([
        flow("contribution", "2026-11-05", "200", "10", "5"),
        flow("redemption", "2026-11-20", "50", "9.4", "4.8"),
      ]),
    );

    expect(Number(result.resultBrl)).toBeLessThan(0);
    expect(Number(result.contributionsBrl)).toBeGreaterThan(0);
    expect(result.narrative).toContain("resultado");
    expectIdentity(result);
  });

  it("closes the identity on a messy, cent-level scenario", () => {
    const result = buildMonthAttribution({
      month: "2026-02",
      opening: { units: "1234.567891", nav: "10.123456", fx: "5.123456" },
      closing: { nav: "9.876543", fx: "5.654321" },
      entries: [
        flow("contribution", "2026-02-03", "17.345678", "10.234567", "5.111111"),
        flow("redemption", "2026-02-11", "9.876543", "10.111111", "5.222222"),
        flow("fee", "2026-02-28", "3.333333", "9.876543", "5.654321"),
      ],
    });

    expectIdentity(result);
    expect(result.lines.map((line) => line.lineNumber)).toEqual(
      Array.from({ length: result.lines.length }, (_, index) => index + 1),
    );
  });

  it("produces a stable checksum for the same input", () => {
    const first = buildMonthAttribution(base([flow("contribution", "2026-11-15", "100", "10.1", "5.05")]));
    const second = buildMonthAttribution(base([flow("contribution", "2026-11-15", "100", "10.1", "5.05")]));

    expect(first.checksum).toBe(second.checksum);
    expect(first.checksum).toHaveLength(64);
  });
});
