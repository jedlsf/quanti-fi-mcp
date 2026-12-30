# API Reference

## Status

This reference describes the four implemented discovery tools and the Phase 4 internal adapter APIs. The MCP server exposes formula metadata only and does not execute calculations.

## Server identity

- MCP name: `quanti-fi`
- Display name: `QuantiFi`
- Purpose: Financial and mathematical formula discovery powered by the QuantiFi SDK.
- QuantiFi package: `@thezelijah/quanti-fi@0.2.0`
- Required catalogue schema: `1.0.0`
- Remote transport: MCP Streamable HTTP.
- Default MCP endpoint: `/mcp`
- Health endpoint: `GET /healthz`
- Local transport: stdio.

## Supported tools

| Tool | Status | Purpose |
|---|---|---|
| `quanti_fi_get_info` | Implemented | Return server, SDK, catalogue, and discovery information. |
| `quanti_fi_list_domains` | Implemented | List domain taxonomy and counts for implemented formulas. |
| `quanti_fi_search_formulas` | Implemented | Search implemented formula metadata. |
| `quanti_fi_describe_formula` | Implemented | Retrieve one implemented formula descriptor by exact ID. |

No calculation tool is registered in this phase.

## `quanti_fi_get_info`

**Input:** Empty object.

**Output:**

| Field | Meaning |
|---|---|
| `name` | Stable MCP server name (`quanti-fi`). |
| `displayName` | Human-readable product name. |
| `serverVersion` | MCP service version. |
| `sdkPackage` | Upstream package name. |
| `sdkVersion` | Exact QuantiFi SDK version pinned by this service. |
| `catalogueSchemaVersion` | Upstream formula catalogue schema version. |
| `discoverableFormulaCount` | Number of formula descriptors marked implemented. |
| `discoverableOperationCount` | Number of public operation references associated with implemented formulas. |
| `capabilities` | Supported capability identifiers. |
| `calculationExecutionAvailable` | Always `false` for this phase. |

The tool does not include planned, in-progress, or deferred catalogue entries in its counts.

## `quanti_fi_list_domains`

Optional inputs:

- `includeFoundations`: boolean, default `true`. Includes mathematical and shared-foundation domains.
- `includeTaxCapability`: boolean, default `true`. Includes the cross-cutting Tax capability.

Each returned domain contains:

- `id`, `name`, `category`, and `summary` from QuantiFi's domain taxonomy.
- `importPath`, when supplied by the upstream taxonomy.
- `discoverableFormulaCount`: count of implemented formula descriptors in the domain.
- `validatedFormulaCount`: count independently marked validated upstream.

Non-implemented formula counts are not exposed by this tool.

## `quanti_fi_search_formulas`

Inputs:

- `query`: required, trimmed, non-empty string, maximum 200 characters.
- `domainId`: optional exact domain identifier, maximum 64 characters.

Only descriptors with upstream `implementationStatus: "implemented"` are returned. The search covers upstream formula IDs, names, descriptions, domain names, source IDs, and public API member references as provided by QuantiFi.

Each result is the canonical upstream formula descriptor, including:

- Stable formula ID and domain.
- Name, description, and source register IDs.
- Implementation and independent validation status.
- MCP compatibility classification and operation mapping.
- Public API references and method parameter/return wire metadata.
- Upstream catalogue source location.

The descriptor is metadata. It is not an executable function reference.

## `quanti_fi_describe_formula`

Input:

- `formulaId`: exact stable formula ID, trimmed, maximum 128 characters.

Returns the canonical descriptor only when the formula exists and its implementation status is `implemented`.

Errors:

- `INVALID_ARGUMENT`: invalid formula ID.
- `FORMULA_NOT_FOUND`: ID is not present in the catalogue.
- `FORMULA_NOT_IMPLEMENTED`: descriptor exists but its implementation status is not executable under the discovery policy.

A formula with `validationStatus: "pending"` may still be discoverable when implemented. Validation status is returned exactly as upstream metadata; it is not changed or inferred.

## Catalogue compatibility

The installed package must expose `FORMULA_CATALOG_SCHEMA_VERSION = "1.0.0"`. A different schema version fails server initialization with `CATALOG_SCHEMA_INCOMPATIBLE`. Review any schema change and update the adapter/contract tests before accepting a new version.

## Error contract

| Code | Meaning |
|---|---|
| `INVALID_ARGUMENT` | Input violates the declared contract. |
| `CATALOG_SCHEMA_INCOMPATIBLE` | The upstream catalogue schema is not supported by this release. |
| `FORMULA_NOT_FOUND` | Formula ID is absent from the catalogue. |
| `FORMULA_NOT_IMPLEMENTED` | Formula exists but is not marked implemented. |
| `RESOURCE_LIMIT_EXCEEDED` | A configured request/resource budget was exceeded. |
| `DEPENDENCY_ERROR` | An upstream SDK or adapter operation failed. |
| `INTERNAL_ERROR` | Unexpected service error; internal details are withheld. |

Public errors never include stack traces, environment values, secrets, headers, or full calculation inputs.

## HTTP behavior

- `POST /mcp`: Streamable HTTP request handling.
- `GET /mcp`: Streamable HTTP GET handling where supported by the MCP protocol.
- `DELETE /mcp`: Streamable HTTP session handling; this server uses sessionless transports.
- `GET /healthz`: JSON liveness response `{"status":"ok","service":"quanti-fi"}`.
- Unknown routes return `404`.
- Request bodies above `MAX_REQUEST_BYTES` return `413`; malformed JSON returns `400`.
- Invalid Host or Origin headers are rejected with `403`; requests without an Origin header are permitted.
- Rate-limited peers receive `429`.

## Precision-safe adapter APIs

These TypeScript APIs are exported from the package entrypoint for application and future execution layers. They are not MCP tools.

| Adapter | Public exports | Wire contract |
|---|---|---|
| MajikMoney | serializeMajikMoney, deserializeMajikMoney, isMajikMoney | Type marker, integer minor-unit amount string, explicit supported ISO 4217 code. |
| QuantiFi Decimal | serializeQuantiFiDecimal, deserializeQuantiFiDecimal, isQuantiFiDecimal | Finite decimal string only; uses the public QuantiFi numeric context. |
| Dates | serializeDateOnly, deserializeDateOnly, serializeIsoDateTime, deserializeIsoDateTime | Validated YYYY-MM-DD or timezone-qualified ISO date-time with at most millisecond precision. |
| Units and quantities | serializeUnitDefinition, deserializeUnitDefinition, serializeQuantity, deserializeQuantity | Explicit SI dimension exponents and decimal-string scale, offset, and quantity value. |
| BigInt | serializeBigInt, deserializeBigInt | Canonical signed base-10 string. |
| Generic results | serializeMcpResult | Bounded recursive JSON conversion for supported primitives, arrays, plain records, and supported runtime values. |

The general serializer enforces maximum depth 32, 10,000 visited nodes, collection length 1,000, and string length 65,536 characters. BigInt, money amount, and Decimal text are limited to 1,024 characters. Unsupported class instances, accessors, cycles, sparse arrays, undefined, symbols, functions, non-finite numbers, and negative zero are rejected.

The explicit registry foundation exports createRegisteredFormulaExecutor() and createFormulaExecutorRegistry(). The registry is empty by default; this phase adds no formula registrations and no calculation tool.

## Explicitly unavailable

Calculation execution, production formula registrations, formula-specific argument validation, typed MCP executor dispatch, and direct calculation parity guarantees remain unavailable. The Phase 4 value adapters and empty registry foundation are internal building blocks only. Clients must not infer that a formula is callable from its public API reference or catalogue metadata.
