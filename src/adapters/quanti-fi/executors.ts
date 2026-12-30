import { BasicFinance } from "@thezelijah/quanti-fi/basic-finance";

/** Exact input contract for BasicFinance.cagr. */
export interface CagrInput {
  readonly beginningValue: string;
  readonly endingValue: string;
  readonly periods: string;
}

/** Exact input contract for BasicFinance.percentageChange. */
export interface PercentageChangeInput {
  readonly previous: string;
  readonly current: string;
}

/** Exact input contract for BasicFinance.ratio. */
export interface RatioInput {
  readonly numerator: string;
  readonly denominator: string;
}

/** Exact input contract for BasicFinance.discountFactor. */
export interface DiscountFactorInput {
  readonly ratePerPeriod: string;
  readonly periods: string;
}

/** Calls the statically imported QuantiFi CAGR method. */
export function executeCagr(input: CagrInput): ReturnType<typeof BasicFinance.cagr> {
  return BasicFinance.cagr(input.beginningValue, input.endingValue, input.periods);
}

/** Calls the statically imported QuantiFi percentage-change method. */
export function executePercentageChange(
  input: PercentageChangeInput,
): ReturnType<typeof BasicFinance.percentageChange> {
  return BasicFinance.percentageChange(input.previous, input.current);
}

/** Calls the statically imported QuantiFi ratio method. */
export function executeRatio(input: RatioInput): ReturnType<typeof BasicFinance.ratio> {
  return BasicFinance.ratio(input.numerator, input.denominator);
}

/** Calls the statically imported QuantiFi discount-factor method. */
export function executeDiscountFactor(
  input: DiscountFactorInput,
): ReturnType<typeof BasicFinance.discountFactor> {
  return BasicFinance.discountFactor(input.ratePerPeriod, input.periods);
}
