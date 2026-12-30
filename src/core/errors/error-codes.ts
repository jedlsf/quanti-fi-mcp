/** Stable service error identifiers exposed through MCP responses. */
export const QUANTIFI_FI_MCP_ERROR_CODES = [
  "INVALID_ARGUMENT",
  "CATALOG_SCHEMA_INCOMPATIBLE",
  "FORMULA_NOT_FOUND",
  "FORMULA_NOT_IMPLEMENTED",
  "FORMULA_NOT_EXECUTABLE",
  "FORMULA_NOT_VALIDATED",
  "RESOURCE_LIMIT_EXCEEDED",
  "DEPENDENCY_ERROR",
  "INTERNAL_ERROR",
] as const;

/** Stable error-code union returned by the MCP integration. */
export type QuantiFiMcpErrorCode = (typeof QUANTIFI_FI_MCP_ERROR_CODES)[number];
