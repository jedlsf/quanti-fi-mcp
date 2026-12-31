# API Reference

This document describes the MCP tools, accepted inputs, responses, error codes, transports, and developer-facing TypeScript exports.

## Server identity

| Item | Value |
|---|---|
| MCP server name | `quanti-fi` |
| Display name | `QuantiFi` |
| Server version | `0.2.0` |
| Upstream package | `@thezelijah/quanti-fi@0.2.0` |
| Catalogue schema | `1.0.0` |
| Remote transport | MCP Streamable HTTP |
| Default MCP path | `/mcp` |
| Local transport | stdio |

The server fails during initialization when the installed QuantiFi catalogue schema is not exactly \`1.0.0\`.

## MCP tools

### `quanti_fi_get_info`

**Purpose:** Inspect the running MCP integration and compare the full upstream catalogue with the operations registered for execution.

**Input:** Empty object.

The response separates total catalogue formula/operation counts, implemented and validation counts, implemented operations available for discovery, executable formulas and operations, and implemented operations not in the static execution allowlist. `calculationExecutionAvailable` and `batchCalculationAvailable` are true only when the composed server has registered static executors.

### `quanti_fi_list_domains`

**Purpose:** Browse the complete upstream domain taxonomy before selecting a formula area.

| Field | Type | Required | Default | Meaning |
|---|---|---:|---:|---|
| `includeFoundations` | boolean | No | `true` | Include mathematical and shared-foundation domains. |
| `includeTaxCapability` | boolean | No | `true` | Include cross-cutting capability domains such as Tax. |

Each domain includes its stable ID, name, category, summary, import path when present, total formula count, implemented/discoverable count, in-progress count, planned count, deferred count, and independently validated count. Use `quanti_fi_list_formulas` to retrieve formula descriptors for a selected domain.

### `quanti_fi_list_formulas`

**Purpose:** Enumerate formula descriptors without a search phrase. This is the complete browsing path for all catalogue states.

| Field | Type | Required | Default | Meaning |
|---|---|---:|---:|---|
| `domainId` | string | No | — | Exact domain ID from `quanti_fi_list_domains`. |
| `implementationStatus` | enum | No | All states | `planned`, `in-progress`, `implemented`, or `deferred`. |
| `validationStatus` | enum | No | All states | `pending`, `validated`, or `not-applicable`. |
| `mcpCompatibility` | enum | No | All states | `direct`, `partial`, `adapter-required`, or `unsupported`. |
| `offset` | integer | No | `0` | Zero-based offset, maximum `100000`. |
| `limit` | integer | No | `25` | Page size from 1 to 100. |

The response contains `formulas`, filtered `total`, `offset`, `limit`, and `hasMore`. Omit all filters to page through the complete upstream catalogue, including descriptors that are not implemented. Enumeration is metadata-only and does not imply that an SDK operation is callable.

### `quanti_fi_search_formulas`

**Purpose:** Find formula metadata by formula ID, name, description, domain, public SDK member, or source reference.

| Field | Type | Required | Limit |
|---|---|---:|---:|
| `query` | string | Yes | 1–200 characters after trimming |
| `domainId` | string | No | 1–64 characters when supplied |
| `implementationStatus` | enum | No | Exact upstream implementation state |
| `validationStatus` | enum | No | Exact upstream validation state |
| `mcpCompatibility` | enum | No | Exact aggregate compatibility state |

Search defaults to `implemented` formulas to preserve the original discovery behavior. Pass an explicit implementation state to search other metadata. Exact phrase search is attempted first; when it has no results, multi-word queries are retried term by term. Use `quanti_fi_list_formulas` when exhaustive enumeration is needed.

### `quanti_fi_describe_formula`

**Purpose:** Retrieve the canonical descriptor for any known formula ID, including planned, in-progress, implemented, and deferred entries.

| Field | Type | Required | Limit |
|---|---|---:|---:|
| `formulaId` | string | Yes | 1–128 characters after trimming |

The descriptor preserves the upstream implementation and validation states, source IDs, domain, operation bindings, recursive parameter/return wire types, and limitations. Implemented entries include candidate request templates where their operation metadata is compatible. A descriptor is never an execution guarantee; use `quanti_fi_calculate` to check the generated static executor allowlist. Unknown IDs return `FORMULA_NOT_FOUND`.

### `quanti_fi_calculate`

**Purpose:** Execute one implemented SDK operation registered in the generated static allowlist.

Use `quanti_fi_describe_formula` first. Copy the exact formula ID, operation ID, and ordered parameter names. The top-level object is strict; `inputs` must be a plain JSON object keyed by the SDK operation's parameter names. For one object parameter named `input`, nest the object under `inputs.input`; do not flatten it.

Decimal values are decimal strings; BigInt values are integer strings; dates use ISO wire representations; MajikMoney uses `{ "__type": "MajikMoney", "amount": "<minor-unit-integer-string>", "currency": "<ISO-4217>" }`. The amount is in minor units (PHP 100.00 is `"10000"`). Unsupported wire shapes, unregistered operations, invalid parameters, and pending-validation policies are rejected. Each calculation runs in a fresh worker process with bounded input, output, concurrency, and wall-clock time.

### `quanti_fi_calculate_batch`

**Purpose:** Execute one to five independent SDK calculation requests in a single tool call.

Each item uses the same formulaId, optional operationId, and parameter-keyed inputs contract as `quanti_fi_calculate`. Items run sequentially in input order to respect worker limits. A failure is returned against that item's index and does not cancel later items; successful items retain their full calculation and validation result. The response reports `count`, `succeeded`, `failed`, and ordered per-item results.

Batch execution is not transactional, does not share state between calculations, and does not resolve dependencies between formulas. Use `quanti_fi_calculate` for a single calculation and submit dependent calculations separately.

## Tool behavior annotations

Every tool advertises explicit behavior hints to MCP clients:

| Annotation | Value | Meaning |
|---|---:|---|
| \`readOnlyHint\` | \`true\` | Discovery and calculation do not change stored data or external systems. |
| \`destructiveHint\` | \`false\` | The tools do not delete, overwrite, or mutate user data. |
| \`openWorldHint\` | \`false\` | The tools use the bundled QuantiFi catalogue and local SDK operations; they do not query public networks or open-ended external entities. |

Every tool also advertises a meaningful display title, parameter-level input descriptions, and a non-empty structured output schema. Output schemas make the response contract machine-readable so an agent does not have to infer result fields from prose. All tools declare `idempotentHint: true` because catalogue reads and pure calculations do not mutate external state. These are descriptive client hints, not security controls. The server still validates requests and enforces its own execution boundaries.

## Error codes

| Code | Meaning |
|---|---|
| `INVALID_ARGUMENT` | The request does not match the accepted input contract. |
| `CATALOG_SCHEMA_INCOMPATIBLE` | The installed upstream catalogue schema is unsupported. |
| `FORMULA_NOT_FOUND` | The formula ID does not exist in the upstream catalogue; truncated IDs may include close canonical-ID suggestions. |
| `FORMULA_NOT_IMPLEMENTED` | The formula exists but is not marked implemented. |
| `FORMULA_NOT_EXECUTABLE` | The formula has no matching approved static executor. |
| `FORMULA_NOT_VALIDATED` | The formula is pending validation and its registration does not permit execution. |
| `RESOURCE_LIMIT_EXCEEDED` | A request, calculation, serialization, concurrency, or execution limit was exceeded. |
| `DEPENDENCY_ERROR` | An upstream SDK or isolated worker operation failed. |
| `INTERNAL_ERROR` | An unexpected internal error occurred. Details are withheld. |

Public errors do not include stack traces, environment values, secrets, headers, raw financial payloads, or worker diagnostics.

## Resource limits

| Boundary | Limit |
|---|---:|
| HTTP request body | 65,536 bytes by default; configurable from 1 KiB to 1 MiB |
| Normalized calculation input | 16,384 bytes |
| Concurrent calculations | 4 per Node process |
| Calculation wall-clock deadline | 2,500 ms, including worker startup and IPC |
| Aggregate calculation output | 131,072 bytes |
| Worker V8 old-space | 64 MiB |
| Recursive JSON depth | 32 |
| Recursive JSON nodes | 10,000 |
| Array/object collection length | 1,000 |
| General string length | 65,536 characters |
| Decimal and BigInt text length | 1,024 characters |

The 64 MiB worker setting is a V8 old-space limit only. It does not cap total resident memory, native allocations, or external buffers. Hosted deployments must also enforce container or operating-system CPU and memory quotas.

Each calculation runs in a fresh child process. The parent enforces the deadline and terminates the child on timeout or protocol failure. Worker IPC uses a strict JSON envelope and an allowlisted environment. Worker standard output and standard error are ignored.

## HTTP endpoints

| Method and path | Behavior |
|---|---|
| \`POST /mcp\` | Streamable HTTP MCP requests. |
| \`GET /mcp\` | Streamable HTTP GET where supported by the MCP transport. |
| \`DELETE /mcp\` | Session handling; the service itself is sessionless. |
| \`GET /healthz\` | Minimal liveness response. |
| \`GET /readyz\` | Readiness response; returns 503 after shutdown begins. |

The service creates a fresh MCP server and transport for each HTTP request while reusing application services and the process-wide calculation gate. Health and readiness endpoints bypass Host/Origin checks for platform probes and disclose only fixed status information. MCP and other application routes remain guarded.

The HTTP transport does not implement user authentication. Use a trusted gateway or reverse proxy for HTTPS, authentication/authorization, network restriction, and shared edge rate limiting before exposing the service publicly. See [Remote HTTP deployment](docs/REMOTE_HTTP.md).

## Configuration

| Environment variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | Runtime mode. |
| `PORT` | `8080` | HTTP listening port. |
| `HOST` | `127.0.0.1` | HTTP bind address. |
| `MCP_TRANSPORT` | `http` | `http` or `stdio`. |
| `MCP_ENDPOINT_PATH` | `/mcp` | MCP HTTP endpoint path. |
| `MCP_ALLOWED_HOSTS` | Local Host values derived from `PORT` | Exact Host header allowlist. |
| `MCP_ALLOWED_ORIGINS` | Local HTTP Origins derived from `PORT` | Exact Origin allowlist. |
| `MAX_REQUEST_BYTES` | `65536` | HTTP body limit. |
| `REQUEST_TIMEOUT_MS` | `30000` | HTTP request timeout. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit window. |
| `RATE_LIMIT_MAX_REQUESTS` | `120` | Requests per window and rate-limit identity. |\n| `MCP_CLIENT_IP_HEADER` | Empty (direct peer) | Optional trusted reverse-proxy header containing one IP address. Set only when the ingress layer overwrites this header and direct access to the service is blocked. |
| `LOG_LEVEL` | `info` | Structured log threshold. |

The rate limiter is in-memory and per process. By default it uses the direct socket peer and never reads X-Forwarded-For. When MCP_CLIENT_IP_HEADER is explicitly configured, it uses only that named header and rejects missing or invalid values. This setting is safe only behind a trusted ingress layer that overwrites the header and prevents direct service access. The public Cloud Run blueprint uses Cloud Armor for a shared edge limit and sets this dedicated header at the load balancer.

## TypeScript entrypoint

The source entrypoint at \`src/index.ts\` exports the integration's developer-facing types and helpers. The repository package is not currently published to npm; these exports are available when working from the source tree or a built distribution.

The entrypoint includes:

- Configuration and server factories: \`parseConfig\`, \`createMcpServer\`, \`createHttpServer\`, \`listenHttpServer\`, \`startStdioServer\`, and \`main\`.
- Application services: \`createCatalogService\`, \`createCalculationService\`, and \`createDefaultFormulaExecutorRegistry\`.
- Catalogue and execution contracts: \`FormulaCatalogPort\`, \`CatalogService\`, \`CalculationService\`, and related descriptor/result types.
- Precision-safe adapters for MajikMoney, QuantiFi Decimal, dates, units, quantities, BigInt, and generic MCP results.
- Security helpers for rate limiting and bounded JSON request parsing.
- Stable integration error codes and \`QuantiFiMcpError\`.

See [Installation Guide](INSTALLATION_GUIDE.md) for copy-ready examples and [Architecture](docs/ARCHITECTURE.md) for component responsibilities.
