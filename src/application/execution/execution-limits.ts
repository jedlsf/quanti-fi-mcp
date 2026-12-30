/**
 * Fixed server-side limits for one isolated calculation process.
 * These are intentionally not caller-configurable; operational tuning belongs
 * in a reviewed deployment change so an MCP client cannot relax its own budget.
 */
export const CALCULATION_LIMITS = Object.freeze({
  /** Maximum normalized input envelope, measured as UTF-8 JSON bytes. */
  maximumInputBytes: 16_384,
  /** Maximum active calculations across this Node process. */
  maximumConcurrentExecutions: 4,
  /** Hard wall-clock deadline, including worker startup and IPC. */
  maximumElapsedMilliseconds: 2_500,
  /** Maximum normalized JSON result envelope returned by a worker. */
  maximumOutputBytes: 131_072,
  /** V8 old-space cap per worker; this is not an operating-system RSS limit. */
  maximumOldSpaceMegabytes: 64,
});
