import { checkMonthlyCash } from "@/domain/attribution/cash-check";
import { generateDemoDataset } from "@/domain/demo/dataset";

describe("cash-flow cross-check", () => {
  it("reconciles all 144 demo months without using the FIFO engine", () => {
    const dataset = generateDemoDataset();
    const failures: string[] = [];
    let checked = 0;

    for (const investor of dataset.investors) {
      for (const summary of investor.summaries) {
        const check = checkMonthlyCash(summary);
        checked += 1;
        if (!check.reconciled) {
          failures.push(
            `${investor.portfolioKey} ${summary.month}: cash=${check.cashDifference} position=${check.closingPositionDifference} identity=${check.identityDifference}`,
          );
        }
      }
    }

    expect(checked).toBe(144);
    expect(failures).toEqual([]);
  });
});
