import { BasicFinance } from "@thezelijah/quanti-fi/basic-finance";

/** Exact input contract for BasicFinance.cagr. */
export interface CagrInput {
  /** Starting value used by the CAGR operation, as a decimal string. */
  readonly beginningValue: string;
  /** Ending value used by the CAGR operation, as a decimal string. */
  readonly endingValue: string;
  /** Number of periods used by the formula, as a decimal string. */
  readonly periods: string;
}

/** Exact input contract for BasicFinance.percentageChange. */
export interface PercentageChangeInput {
  /** Previous value used by percentage-change calculation, as a decimal string. */
  readonly previous: string;
  /** Current value used by percentage-change calculation, as a decimal string. */
  readonly current: string;
}

/** Exact input contract for BasicFinance.ratio. */
export interface RatioInput {
  /** Numerator supplied to the ratio operation, as a decimal string. */
  readonly numerator: string;
  /** Denominator supplied to the ratio operation, as a decimal string. */
  readonly denominator: string;
}

/** Exact input contract for BasicFinance.discountFactor. */
export interface DiscountFactorInput {
  /** Discount rate for one period, as a decimal string. */
  readonly ratePerPeriod: string;
  /** Number of periods used by the formula, as a decimal string. */
  readonly periods: string;
}

/**
 * Calls the statically imported QuantiFi CAGR method.
 * @param input Validated beginning value, ending value, and period count.
 * @returns The result produced by the public QuantiFi SDK method.
 */
export function executeCagr(input: CagrInput): ReturnType<typeof BasicFinance.cagr> {
  return BasicFinance.cagr(input.beginningValue, input.endingValue, input.periods);
}

/**
 * Calls the statically imported QuantiFi percentage-change method.
 * @param input Validated previous and current values.
 * @returns The result produced by the public QuantiFi SDK method.
 */
export function executePercentageChange(
  input: PercentageChangeInput,
): ReturnType<typeof BasicFinance.percentageChange> {
  return BasicFinance.percentageChange(input.previous, input.current);
}

/**
 * Calls the statically imported QuantiFi ratio method.
 * @param input Validated numerator and denominator.
 * @returns The result produced by the public QuantiFi SDK method.
 */
export function executeRatio(input: RatioInput): ReturnType<typeof BasicFinance.ratio> {
  return BasicFinance.ratio(input.numerator, input.denominator);
}

/**
 * Calls the statically imported QuantiFi discount-factor method.
 * @param input Validated rate per period and number of periods.
 * @returns The result produced by the public QuantiFi SDK method.
 */
export function executeDiscountFactor(
  input: DiscountFactorInput,
): ReturnType<typeof BasicFinance.discountFactor> {
  return BasicFinance.discountFactor(input.ratePerPeriod, input.periods);
}
