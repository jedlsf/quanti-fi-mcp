/**
 * Initial package entrypoint.
 * The MCP server and calculation tools are added in later implementation milestones.
 */
export { parseConfig, type AppConfig } from "./config/env.js";
export {
  QUANTIFI_FI_MCP_ERROR_CODES,
  QuantiFiMcpError,
  type ErrorDetails,
  type QuantiFiMcpErrorCode,
  type QuantiFiMcpErrorInput,
} from "./core/errors/index.js";
export type { JsonObject, JsonPrimitive, JsonValue } from "./core/types/index.js";
