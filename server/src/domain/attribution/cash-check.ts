import { Decimal } from "./decimal";

type Numeric = string | number | { toString(): string };

export type CashCheckInput = {
  openingBrl: Numeric;
  closingBrl: Numeric;
  openingUsd?: Numeric;
  closingUsd?: Numeric;
  openingUnits: Numeric;
  closingUnits: Numeric;
  openingNavUsd: Numeric;
  closingNavUsd: Numeric;
  openingFxRate: Numeric;
  closingFxRate: Numeric;
  contributionsBrl: Numeric;
  redemptionsBrl: Numeric;
  feesBrl: Numeric;
  assetEffectBrl: Numeric;
  fxEffectBrl: Numeric;
  interactionBrl: Numeric;
  resultBrl: Numeric;
};

export type CashCheckResult = {
  resultFromCash: string;
  cashDifference: string;
  openingPosition: string;
  closingPosition: string;
  openingPositionDifference: string;
  closingPositionDifference: string;
  identityDifference: string;
  maxDifference: string;
  reconciled: boolean;
};

const MONEY_TOLERANCE = "0.05";

const d = (value: Numeric): Decimal => new Decimal(value.toString());

const money = (value: Decimal): Decimal => value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

const absMax = (values: Decimal[]): Decimal =>
  values.reduce((max, value) => (value.abs().gt(max) ? value.abs() : max), new Decimal(0));

/**
 * Independent cash-flow cross-check.
 *
 * It deliberately does not use the FIFO lot engine or the attribution fields.
 * It recomputes the opening and closing values from units × NAV × FX, derives
 * the result from the cash-flow identity and compares that with the reported
 * result. The accounting identity is checked separately.
 */
export function checkMonthlyCash(input: CashCheckInput): CashCheckResult {
  const openingPosition = money(d(input.openingUnits).mul(d(input.openingNavUsd)).mul(d(input.openingFxRate)));
  const closingPosition = money(d(input.closingUnits).mul(d(input.closingNavUsd)).mul(d(input.closingFxRate)));

  const resultFromCash = money(
    closingPosition
      .minus(openingPosition)
      .minus(d(input.contributionsBrl))
      .plus(d(input.redemptionsBrl)),
  );

  const identity = money(
    d(input.openingBrl)
      .plus(d(input.contributionsBrl))
      .minus(d(input.redemptionsBrl))
      .minus(d(input.feesBrl))
      .plus(d(input.assetEffectBrl))
      .plus(d(input.fxEffectBrl))
      .plus(d(input.interactionBrl)),
  );

  const cashDifference = money(d(input.resultBrl).minus(resultFromCash));
  const openingPositionDifference = money(d(input.openingBrl).minus(openingPosition));
  const closingPositionDifference = money(d(input.closingBrl).minus(closingPosition));
  const identityDifference = money(d(input.closingBrl).minus(identity));
  const maxDifference = absMax([
    cashDifference,
    openingPositionDifference,
    closingPositionDifference,
    identityDifference,
  ]);

  return {
    resultFromCash: resultFromCash.toFixed(2),
    cashDifference: cashDifference.toFixed(2),
    openingPosition: openingPosition.toFixed(2),
    closingPosition: closingPosition.toFixed(2),
    openingPositionDifference: openingPositionDifference.toFixed(2),
    closingPositionDifference: closingPositionDifference.toFixed(2),
    identityDifference: identityDifference.toFixed(2),
    maxDifference: maxDifference.toFixed(2),
    reconciled: maxDifference.lte(MONEY_TOLERANCE),
  };
}
