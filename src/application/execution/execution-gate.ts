import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import { CALCULATION_LIMITS } from "./execution-limits.js";

/** Process-wide admission gate shared by all calculation-service instances. */
export interface CalculationExecutionGate {
  /** Reserve one calculation slot, returning false when the cap is full. */
  tryAcquire(): boolean;
  /** Release a previously acquired slot. */
  release(): void;
}

/**
 * Creates an execution gate with a fixed upper bound.
 * @param maximumConcurrentExecutions Maximum active calculation count.
 * @returns A gate with no queue and no externally readable counter.
 */
export function createCalculationExecutionGate(
  maximumConcurrentExecutions = CALCULATION_LIMITS.maximumConcurrentExecutions,
): CalculationExecutionGate {
  if (
    !Number.isSafeInteger(maximumConcurrentExecutions) ||
    maximumConcurrentExecutions < 1 ||
    maximumConcurrentExecutions > 64
  ) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "The calculation concurrency limit is outside the supported range.",
    });
  }

  let activeExecutions = 0;
  return Object.freeze({
    tryAcquire: (): boolean => {
      if (activeExecutions >= maximumConcurrentExecutions) return false;
      activeExecutions += 1;
      return true;
    },
    release: (): void => {
      if (activeExecutions === 0) {
        throw new QuantiFiMcpError({
          code: "INTERNAL_ERROR",
          message: "A calculation execution slot was released without being acquired.",
        });
      }
      activeExecutions -= 1;
    },
  });
}

/**
 * Shared across all services in this Node process. Stateless HTTP composes a
 * new MCP server per request, so a service-local counter would reset each time.
 */
export const sharedCalculationExecutionGate = createCalculationExecutionGate();
