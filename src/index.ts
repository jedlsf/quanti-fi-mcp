/** Public integration entrypoint for QuantiFi MCP. */
/** Validated runtime configuration and environment parsing. */
export { parseConfig, type AppConfig } from "./config/env.js";
/** Server and upstream catalogue version constants. */
export {
  SERVER_VERSION,
  QUANTIFI_SDK_VERSION,
  SUPPORTED_CATALOG_SCHEMA_VERSION,
} from "./config/version.js";
/** Stable public error codes and the typed integration error. */
export {
  QUANTIFI_FI_MCP_ERROR_CODES,
  QuantiFiMcpError,
  type ErrorDetails,
  type QuantiFiMcpErrorCode,
  type QuantiFiMcpErrorInput,
} from "./core/errors/index.js";
/** JSON-compatible public wire types. */
export type { JsonObject, JsonPrimitive, JsonValue } from "./core/types/index.js";
/** QuantiFi catalogue adapter and catalogue application contracts. */
export { createQuantiFiCatalogAdapter } from "./adapters/quanti-fi/catalog.js";
/** Catalogue discovery service and its public request/response contracts. */
export {
  createCatalogService,
  type CatalogService,
  type CatalogServiceOptions,
  type ListDomainsInput,
  type SearchFormulasInput,
  type QuantiFiMcpInfo,
  type QuantiFiMcpDomainSummary,
  type QuantiFiMcpCapability,
} from "./application/catalog/catalog-service.js";
/** Upstream catalogue descriptor and port contracts. */
export type {
  CatalogDomainSummary,
  CatalogFormulaDescriptor,
  CatalogStats,
  FormulaCatalogPort,
} from "./application/catalog/catalog-port.js";
/** Formula calculation use cases and fixed resource budgets. */
export {
  createCalculationService,
  CALCULATION_LIMITS,
  type CalculationService,
  type CalculationResult,
  type CalculateFormulaInput,
} from "./application/execution/calculation-service.js";
/** Default statically registered formula execution allowlist. */
export { createDefaultFormulaExecutorRegistry } from "./application/execution/default-executors.js";
/** MCP server factory and composition options. */
export { createMcpServer, type CreateMcpServerOptions } from "./server/create-server.js";
/** Streamable HTTP listener and its dependency overrides. */
export { createHttpServer, listenHttpServer, type HttpServerDependencies } from "./server/transport/http.js";
/** Local stdio transport startup. */
export { startStdioServer } from "./server/transport/stdio.js";
/** Bounded in-memory request rate limiter. */
export { createFixedWindowRateLimiter, type FixedWindowRateLimiterOptions, type RateLimiter } from "./security/rate-limiter.js";
/** Bounded JSON request parsing and public request-body errors. */
export {
  InvalidJsonRequestError,
  RequestBodyTooLargeError,
  readJsonRequestBody,
} from "./security/request-body.js";
/** Executable application entrypoint. */
export { main } from "./main.js";

/** Precision-safe value adapters and bounded MCP serialization. */

export {
  MAX_MONEY_AMOUNT_LENGTH,
  deserializeMajikMoney,
  isMajikMoney,
  serializeMajikMoney,
  type MajikMoneyWireValue,
} from "./adapters/money/index.js";
export {
  deserializeDateOnly,
  deserializeIsoDateTime,
  deserializeQuantity,
  deserializeQuantiFiDecimal,
  deserializeUnitDefinition,
  isQuantiFiDecimal,
  isQuantity,
  isUnitDefinition,
  serializeDateOnly,
  serializeIsoDateTime,
  serializeQuantity,
  serializeQuantiFiDecimal,
  serializeUnitDefinition,
  type QuantityWireValue,
  type UnitDefinitionWireValue,
} from "./adapters/quanti-fi/values.js";
export {
  deserializeBigInt,
  serializeBigInt,
  serializeMcpResult,
  SERIALIZATION_LIMITS,
  MAX_BIGINT_STRING_LENGTH,
} from "./adapters/serialization/index.js";
/** Explicit formula executor registry contracts. */
export {
  createFormulaExecutorRegistry,
  createRegisteredFormulaExecutor,
  type FormulaExecutorDefinition,
  type FormulaExecutorPublicApi,
  type FormulaExecutorRegistry,
  type FormulaValidationPolicy,
  type RegisteredFormulaExecutor,
} from "./registry/executor-registry.js";
