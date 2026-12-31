# API Reference

This document describes the MCP tools, accepted inputs, responses, error codes, transports, and developer-facing TypeScript exports.

## Server identity

| Item | Value |
|---|---|
| MCP server name | `quanti-fi` |
| Display name | `QuantiFi` |
| Server version | `0.1.0` |
| Upstream package | `@thezelijah/quanti-fi@0.2.0` |
| Catalogue schema | `1.0.0` |
| Remote transport | MCP Streamable HTTP |
| Default MCP path | `/mcp` |
| Local transport | stdio |

The server fails during initialization when the installed QuantiFi catalogue schema is not exactly \`1.0.0\`.

## MCP tools

### \`quanti_fi_get_info\`

**Purpose:** Return server identity, upstream SDK and catalogue versions, discoverable counts, and available capabilities.

**Input:** Empty object.

The result includes `calculationExecutionAvailable`. It is true only when the composed server has at least one static formula executor.

### \`quanti_fi_list_domains\`

**Purpose:** List the upstream financial and mathematical domain taxonomy.

| Field | Type | Required | Default | Meaning |
|---|---|---:|---:|---|
| \`includeFoundations\` | boolean | No | \`true\` | Include mathematical and shared-foundation domains. |
| \`includeTaxCapability\` | boolean | No | \`true\` | Include cross-cutting capability domains. |

Each item includes the upstream ID, name, category, summary, optional public import path, number of implemented formula descriptors, and independently validated formula count.

### \`quanti_fi_search_formulas\`

**Purpose:** Search formula metadata.

| Field | Type | Required | Limit |
|---|---|---:|---:|
| \`query\` | string | Yes | 1–200 characters after trimming |
| \`domainId\` | string | No | 1–64 characters when supplied |

Search returns only descriptors whose upstream `implementationStatus` is `implemented`. It preserves the upstream `validationStatus`; an implemented formula is not necessarily validated.

### \`quanti_fi_describe_formula\`

**Purpose:** Retrieve the canonical upstream descriptor for one formula.

| Field | Type | Required | Limit |
|---|---|---:|---:|
| \`formulaId\` | string | Yes | 1–128 characters after trimming |

The formula ID is an exact stable ID. Unknown IDs return `FORMULA_NOT_FOUND`; known descriptors that are not implemented return `FORMULA_NOT_IMPLEMENTED`.

### \`quanti_fi_calculate\`

**Purpose:** Execute an implemented QuantiFi SDK operation included in the generated static allowlist.

**Input shape:**

~~~json
{
  "formulaId": "BF.RATIO",
  "inputs": {
    "numerator": "12",
    "denominator": "4"
  }
}
~~~

The top-level object is strict. `inputs` must be a plain JSON object. Each formula has its own strict input schema. Unknown fields, missing fields, JSON number values, non-decimal strings, and unsupported formula IDs are rejected.

The executable set is generated from the installed QuantiFi SDK catalogue during build; it is not a hard-coded list in this document. Use `quanti_fi_search_formulas` to discover implemented formula IDs and `quanti_fi_describe_formula` to retrieve the exact operation IDs, parameter names, wire types, and copyable request templates. When an exact multi-word search has no results, the MCP retries the individual query terms and merges their matches.

Every calculation request must use an exact formula ID. An `operationId`, when supplied, is a distinct identifier and must be copied in full from the descriptor; do not reuse the formula ID as the operation ID. It may be omitted when the formula has exactly one executable operation. The `inputs` object is keyed by the exact SDK parameter names. If the SDK method accepts one object parameter named `input`, send that object under `inputs.input`; do not flatten its properties into `inputs`.

MajikMoney inputs use this lossless wire value:

~~~json
{
  "__type": "MajikMoney",
  "amount": "10000",
  "currency": "PHP"
}
~~~

The amount is a canonical integer string in minor currency units; for example, PHP 100.00 is represented as `"10000"`. Decimal values are decimal strings. The MCP hydrates these values into the SDK's runtime types before invoking its statically imported public operation.

**Successful result fields:**

| Field | Meaning |
|---|---|
| `formulaId` | Canonical upstream formula ID. |
| `formulaName` | Upstream formula name. |
| `validationStatus` | Upstream validation state, returned without modification. |
| `validationNotice` | Present when independent validation is still pending. |
| `result` | Bounded JSON-safe result. Decimal values are represented as strings. |

The SDK catalogue remains the source of truth for implementation and independent validation status. Every successful response preserves that status and includes a notice when validation is pending. A passing MCP calculation is not an independent validation claim.

An implemented formula absent from the generated executor registry remains discovery-only and returns `FORMULA_NOT_EXECUTABLE` when a calculation is requested.

## Tool behavior annotations

Every tool advertises explicit behavior hints to MCP clients:

| Annotation | Value | Meaning |
|---|---:|---|
| \`readOnlyHint\` | \`true\` | Discovery and calculation do not change stored data or external systems. |
| \`destructiveHint\` | \`false\` | The tools do not delete, overwrite, or mutate user data. |
| \`openWorldHint\` | \`false\` | The tools use the bundled QuantiFi catalogue and local SDK operations; they do not query public networks or open-ended external entities. |

These are descriptive client hints, not security controls. The server still validates requests and enforces its own execution boundaries.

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
