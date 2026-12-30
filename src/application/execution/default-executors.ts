import { z } from "zod";
import { deserializeQuantiFiDecimal } from "../../adapters/quanti-fi/values.js";
import {
  executeCagr,
  executeDiscountFactor,
  executePercentageChange,
  executeRatio,
} from "../../adapters/quanti-fi/executors.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import {
  createFormulaExecutorRegistry,
  createRegisteredFormulaExecutor,
} from "../../registry/executor-registry.js";

const decimalText = z.string().min(1).max(1024).refine((value) => {
  try {
    deserializeQuantiFiDecimal(value);
    return true;
  } catch {
    return false;
  }
}, { message: "Value must be a supported finite decimal string." });

const cagrSchema = z.object({
  beginningValue: decimalText,
  endingValue: decimalText,
  periods: decimalText,
}).strict();

const percentageChangeSchema = z.object({
  previous: decimalText,
  current: decimalText,
}).strict();

const ratioSchema = z.object({
  numerator: decimalText,
  denominator: decimalText,
}).strict();

const discountFactorSchema = z.object({
  ratePerPeriod: decimalText,
  periods: decimalText,
}).strict();

type CagrInput = z.infer<typeof cagrSchema>;
type PercentageChangeInput = z.infer<typeof percentageChangeSchema>;
type RatioInput = z.infer<typeof ratioSchema>;
type DiscountFactorInput = z.infer<typeof discountFactorSchema>;

function parseSchema<TSchema extends z.ZodType>(schema: TSchema, value: unknown): z.infer<TSchema> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Formula inputs do not match the registered input contract.",
    });
  }
  return result.data;
}

const pendingReviewRationale = "Direct SDK parity and input-contract tests are included in this phase. Upstream validation remains pending and is disclosed in every calculation result.";

/**
 * Creates the default curated formula registry.
 *
 * Only four scalar BasicFinance operations are exposed. Each has an explicit
 * pending-validation policy and review rationale; the calculation response
 * discloses that independent upstream validation remains pending.
 * All other catalogue entries remain discovery-only.
 *
 * @returns Immutable registry containing the four explicitly approved formula handlers.
 */
export function createDefaultFormulaExecutorRegistry() {
  const executors = [
    createRegisteredFormulaExecutor<CagrInput, ReturnType<typeof executeCagr>>({
      formulaId: "BF.CAGR",
      publicApi: {
        importPath: "@thezelijah/quanti-fi/basic-finance",
        exportName: "BasicFinance",
        memberName: "cagr",
        memberKind: "static-method",
      },
      inputParameterNames: ["beginningValue", "endingValue", "periods"],
      validationPolicy: "allow-pending",
      pendingValidationRationale: pendingReviewRationale,
      parseInput: (value) => parseSchema(cagrSchema, value),
      execute: executeCagr,
    }),
    createRegisteredFormulaExecutor<PercentageChangeInput, ReturnType<typeof executePercentageChange>>({
      formulaId: "BF.PERCENTAGE_CHANGE",
      publicApi: {
        importPath: "@thezelijah/quanti-fi/basic-finance",
        exportName: "BasicFinance",
        memberName: "percentageChange",
        memberKind: "static-method",
      },
      inputParameterNames: ["previous", "current"],
      validationPolicy: "allow-pending",
      pendingValidationRationale: pendingReviewRationale,
      parseInput: (value) => parseSchema(percentageChangeSchema, value),
      execute: executePercentageChange,
    }),
    createRegisteredFormulaExecutor<RatioInput, ReturnType<typeof executeRatio>>({
      formulaId: "BF.RATIO",
      publicApi: {
        importPath: "@thezelijah/quanti-fi/basic-finance",
        exportName: "BasicFinance",
        memberName: "ratio",
        memberKind: "static-method",
      },
      inputParameterNames: ["numerator", "denominator"],
      validationPolicy: "allow-pending",
      pendingValidationRationale: pendingReviewRationale,
      parseInput: (value) => parseSchema(ratioSchema, value),
      execute: executeRatio,
    }),
    createRegisteredFormulaExecutor<DiscountFactorInput, ReturnType<typeof executeDiscountFactor>>({
      formulaId: "BF.DISCOUNT_FACTOR",
      publicApi: {
        importPath: "@thezelijah/quanti-fi/basic-finance",
        exportName: "BasicFinance",
        memberName: "discountFactor",
        memberKind: "static-method",
      },
      inputParameterNames: ["ratePerPeriod", "periods"],
      validationPolicy: "allow-pending",
      pendingValidationRationale: pendingReviewRationale,
      parseInput: (value) => parseSchema(discountFactorSchema, value),
      execute: executeDiscountFactor,
    }),
  ];

  return createFormulaExecutorRegistry(executors);
}
