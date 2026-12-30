# API Reference

## Status

This reference describes four discovery tools, one curated calculation tool, the Phase 4 internal adapter APIs, the sessionless HTTP protocol, and the operational endpoints. QuantiFi remains the formula source of truth. The current calculation registry contains four scalar BasicFinance operations only.

## Server identity

- MCP name: quanti-fi
- Display name: QuantiFi
- QuantiFi package: @thezelijah/quanti-fi@0.2.0
- Required catalogue schema: 1.0.0
- Remote transport: MCP Streamable HTTP.
- Default MCP endpoint: /mcp
- Liveness endpoint: GET /healthz
- Readiness endpoint: GET /readyz
- Local transport: stdio.

## Supported tools

| Tool | Status | Purpose |
|---|---|---|
| quanti_fi_get_info | Implemented | Return server, SDK, catalogue, and active capabilities. |
| quanti_fi_list_domains | Implemented | List domain taxonomy and counts for implemented formulas. |
| quanti_fi_search_formulas | Implemented | Search implemented formula metadata. |
| quanti_fi_describe_formula | Implemented | Retrieve one implemented formula descriptor by exact ID. |
| quanti_fi_calculate | Implemented | Execute one explicitly registered formula by exact stable ID. |

## quanti_fi_get_info

Input: empty object.

Output includes server identity/version, exact SDK and catalogue versions, discoverable formula/operation counts, capabilities, and calculationExecutionAvailable. The calculation flag is true only when the composed server contains at least one static executor.

## quanti_fi_list_domains

Optional inputs:
- includeFoundations: boolean, default true.
- includeTaxCapability: boolean, default true.

Each returned domain contains its upstream ID, name, category, summary, optional public import path, discoverableFormulaCount for implemented formulas, and independently validatedFormulaCount.

## quanti_fi_search_formulas

Inputs:
- query: required, trimmed, non-empty string, maximum 200 characters.
- domainId: optional exact domain identifier, maximum 64 characters.

Only descriptors with upstream implementationStatus implemented are returned. The results preserve validationStatus exactly; implemented does not imply validated.

## quanti_fi_describe_formula

Input:
- formulaId: exact stable formula ID, trimmed, maximum 128 characters.

Returns the canonical descriptor only when the formula exists and its implementation status is implemented. Unvalidated formulas remain discoverable with their original validation status.

## quanti_fi_calculate

Input schema:

~~~json
{
  "formulaId": "BF.CAGR",
  "inputs": {
    "beginningValue": "100",
    "endingValue": "150",
    "periods": "3"
  }
}
~~~

The top-level object is strict. Inputs must be an object, not an array or scalar. Every formula has a separate strict parser, rejects unknown fields, and accepts decimal strings only for scalar numeric parameters. JSON number inputs are rejected.

### Registered formulas

| Formula ID | Static SDK operation | Required input fields |
|---|---|---|
| BF.CAGR | BasicFinance.cagr | beginningValue, endingValue, periods |
| BF.PERCENTAGE_CHANGE | BasicFinance.percentageChange | previous, current |
| BF.RATIO | BasicFinance.ratio | numerator, denominator |
| BF.DISCOUNT_FACTOR | BasicFinance.discountFactor | ratePerPeriod, periods |

All handlers call statically imported QuantiFi methods through the QuantiFi adapter. Before execution, the service verifies that the upstream descriptor is implemented, directly compatible, exact-mapped, and still matches the registered public API identity and ordered required parameter names.

### Response

Successful responses contain:
- formulaId: canonical formula ID.
- formulaName: upstream formula name.
- validationStatus: exact upstream validation state.
- validationNotice: present when the formula's validation status is pending.
- result: normalized JSON-safe SDK result. Decimal results are decimal strings.

The four initial formulas are individually opted in while their upstream validation status remains pending. The response makes this status explicit. The opt-in does not change the upstream catalogue status or claim independent validation.

### Unregistered formulas

A formula may be discoverable but not executable. Any implemented formula absent from the static registry returns FORMULA_NOT_EXECUTABLE. Catalogue metadata cannot create or select an executor.

### Resource budgets

- Normalized calculation input: maximum 16,384 UTF-8 JSON bytes.
- Concurrent calculations: maximum 4 across the entire Node process, including separate stateless HTTP request handlers.
- Execution deadline: maximum 2,500 ms, measured by the parent and including worker startup and IPC. A synchronous runaway worker is terminated by the parent.
- Aggregate serialized output: maximum 131,072 UTF-8 JSON bytes.
- Worker V8 old-space: 64 MiB per calculation process.
- Existing recursive serialization limits remain in force: depth 32, 10,000 nodes, collection length 1,000, and general string length 65,536.
- Decimal and BigInt adapter text: maximum 1,024 characters.

Each call runs in a fresh child process. The child receives only a JSON envelope containing formulaId and normalized inputs. It resolves the formula ID through the statically imported default registry; it does not accept a caller-selected module, export, member name, expression, or command. Worker stdout/stderr are suppressed and the environment is allowlisted.

The 64 MiB setting applies only to the V8 old-generation heap. It is not a total resident-set-size, native-memory, external-buffer, or operating-system limit. Deployment-level CPU and memory quotas remain required for hosted execution.

### Error handling and redaction

Worker failures return only an allowlisted stable error code. The parent maps those codes to fixed public messages. Worker exception messages, causes, details, diagnostics, stack traces, stdout, and stderr are not forwarded. Malformed, duplicate, or unexpected IPC responses fail closed as DEPENDENCY_ERROR.

## Catalogue compatibility

The installed package must expose FORMULA_CATALOG_SCHEMA_VERSION = 1.0.0. A different schema version fails server initialization with CATALOG_SCHEMA_INCOMPATIBLE.

## Error contract

| Code | Meaning |
|---|---|
| INVALID_ARGUMENT | Input violates the declared contract. |
| CATALOG_SCHEMA_INCOMPATIBLE | The upstream catalogue schema is not supported. |
| FORMULA_NOT_FOUND | Formula ID is absent from the catalogue. |
| FORMULA_NOT_IMPLEMENTED | Formula exists but is not marked implemented. |
| FORMULA_NOT_EXECUTABLE | Formula is implemented but has no matching approved static executor. |
| FORMULA_NOT_VALIDATED | Formula validation is pending and that registration has not opted in. |
| RESOURCE_LIMIT_EXCEEDED | A configured request or execution budget was exceeded. |
| DEPENDENCY_ERROR | An upstream SDK or isolated worker operation failed. |
| INTERNAL_ERROR | Unexpected service error; internal details are withheld. |

Public errors never include stack traces, environment values, secrets, headers, or raw financial payloads.

## HTTP behavior

- POST /mcp: Streamable HTTP request handling.
- GET /mcp: Streamable HTTP GET handling where supported by MCP.
- DELETE /mcp: Streamable HTTP session handling; the server uses sessionless transports.
- GET /healthz: minimal liveness response. Returns HTTP 200 and { status: "ok", service: "quanti-fi" } while the process can respond.
- GET /readyz: readiness response. Returns HTTP 200 and { status: "ready", service: "quanti-fi" } after the listener starts; returns HTTP 503 and status "not_ready" after shutdown begins.
- /healthz and /readyz intentionally bypass Host/Origin validation for platform probes. They disclose no environment, dependency, or calculation data. All MCP and other routes remain protected by the configured Host/Origin checks.
- Unknown routes return 404.
- Oversized HTTP request bodies return 413.
- Invalid Host or Origin headers return 403; requests without Origin are permitted.
- Rate-limited peers receive 429.
- Successful ordinary HTTP responses include an opaque x-request-id header. Platform probe requests are not request-logged.

The HTTP service remains sessionless: each MCP request creates a new MCP server/transport pair while application services and the process-wide execution gate are shared for the lifetime of the HTTP server.

## Structured request logs

The HTTP transport emits one JSON log record when an ordinary request completes. The record contains only severity, message, service name, opaque request ID, method, route class (mcp or other), status code, and duration in milliseconds. Health/readiness probes are excluded. Request and calculation bodies, formula IDs/inputs/results, remote IP addresses, headers, cookies, authorization values, exception text, and stack traces are not logged.

## Precision-safe adapter APIs

These TypeScript APIs are exported from the package entrypoint for application and execution layers. They are not MCP tools.

| Adapter | Public exports | Wire contract |
|---|---|---|
| MajikMoney | serializeMajikMoney, deserializeMajikMoney, isMajikMoney | Type marker, integer minor-unit amount string, explicit supported ISO 4217 code. |
| QuantiFi Decimal | serializeQuantiFiDecimal, deserializeQuantiFiDecimal, isQuantiFiDecimal | Finite decimal string only; uses the public QuantiFi numeric context. |
| Dates | serializeDateOnly, deserializeDateOnly, serializeIsoDateTime, deserializeIsoDateTime | Validated YYYY-MM-DD or timezone-qualified ISO date-time with at most millisecond precision. |
| Units and quantities | serializeUnitDefinition, deserializeUnitDefinition, serializeQuantity, deserializeQuantity | Explicit SI dimension exponents and decimal-string scale, offset, and quantity value. |
| BigInt | serializeBigInt, deserializeBigInt | Canonical signed base-10 string. |
| Generic results | serializeMcpResult | Bounded recursive JSON conversion for supported primitives, arrays, plain records, and supported runtime values. |

The explicit registry exports createRegisteredFormulaExecutor() and createFormulaExecutorRegistry(). The default registry is populated only by four explicit Phase 5 application registrations. No tool or registration is generated from the catalogue.
