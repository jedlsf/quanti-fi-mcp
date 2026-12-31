# API Reference

This document describes the MCP tools, accepted inputs, responses, error codes, transports, and developer-facing TypeScript exports.

## Server identity

| Item | Value |
|---|---|
| MCP server name | \`quanti-fi\` |
| Display name | \`QuantiFi\` |
| Server version | \`0.1.0\` |
| Upstream package | \`@thezelijah/quanti-fi@0.2.0\` |
| Catalogue schema | \`1.0.0\` |
| Default transport | stdio |
| Optional transport | MCP Streamable HTTP |
| Default HTTP path | \`/mcp\` |

The server fails during initialization when the installed QuantiFi catalogue schema is not exactly \`1.0.0\`.

## MCP tools

### \`quanti_fi_get_info\`

**Purpose:** Return server identity, upstream SDK and catalogue versions, discoverable counts, and available capabilities.

**Input:** Empty object.

The result includes \`calculationExecutionAvailable\`, which is true when the generated static operation registry contains at least one callable SDK operation.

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

Search returns only descriptors whose upstream \`implementationStatus\` is \`implemented\`. It preserves the upstream \`validationStatus\`; an implemented formula is not necessarily independently validated.

### \`quanti_fi_describe_formula\`

**Purpose:** Retrieve the canonical upstream descriptor for one formula.

| Field | Type | Required | Limit |
|---|---|---:|---:|
| \`formulaId\` | string | Yes | 1–128 characters after trimming |

The descriptor includes the formula ID, owning domain, description, source IDs, implementation and validation states, aggregate MCP compatibility, and operation descriptors. Each operation descriptor includes its exact \`operationId\`, public SDK API identity, ordered parameter names/types, result type, and compatibility limitations. Use this tool before calculating.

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

**Fields:**

| Field | Type | Required | Meaning |
|---|---|---:|---|
| \`formulaId\` | string | Yes | Exact stable formula ID from the catalogue. |
| \`operationId\` | string | No | Exact operation ID; required when the formula has multiple registered operations. |
| \`inputs\` | object | Yes | Plain JSON object keyed by the exact SDK parameter names. |

Each formula operation has its own catalogue-derived input contract. Unknown fields, missing required fields, invalid wire values, unsupported types, or unregistered operation IDs are rejected. Optional and rest parameters are supported when their types have compatible wire adapters.

For grouped formulas, use the exact \`operationId\` returned by \`quanti_fi_describe_formula\`:

~~~json
{
  "formulaId": "FORMULA.FAMILY.ID",
  "operationId": "EXACT.OPERATION.ID",
  "inputs": {
    "value": "1"
  }
}
~~~

The example IDs and field names above are illustrative. Never infer IDs or parameter names; inspect the installed descriptor.

**Successful result fields:**

| Field | Meaning |
|---|---|
| \`formulaId\` | Canonical upstream formula ID. |
| \`formulaName\` | Upstream formula name. |
| \`operationId\` | Exact SDK operation selected for execution. |
| \`operationName\` | Upstream SDK operation name. |
| \`validationStatus\` | Upstream validation state, returned without modification. |
| \`validationNotice\` | Present when independent validation is still pending. |
| \`result\` | Bounded JSON-safe result. Decimal values use strings; BigInt values use integer strings. |

The callable set is generated from implemented SDK formula descriptors with supported public function/static-method bindings, resolvable mappings, and fully supported lossless input and return wire types. The generated source contains static TypeScript imports and direct calls. Catalogue metadata is not used for runtime dynamic imports, reflection, property-name dispatch, or code evaluation.

Operations that are planned, in-progress, deferred, unresolved, instance-based, callback-based, unsupported, or require a missing type adapter remain discovery-only. Run \`npm run generate:executors\` to refresh the generated registry and \`docs/FORMULA_EXECUTION_COVERAGE.md\` report. See [Formula execution and SDK coverage](docs/FORMULA_EXECUTION.md).

A formula marked implemented is not necessarily independently validated. The SDK validation state is preserved in every result. Pending formulas are allowed only through the generated static operation registry and return an explicit validation notice. This is not a validation, compliance, audit, or certification claim.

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
| \`INVALID_ARGUMENT\` | The request does not match the accepted input contract. |
| \`CATALOG_SCHEMA_INCOMPATIBLE\` | The installed upstream catalogue schema is unsupported. |
| \`FORMULA_NOT_FOUND\` | The formula ID does not exist in the upstream catalogue. |
| \`FORMULA_NOT_IMPLEMENTED\` | The formula exists but is not marked implemented. |
| \`FORMULA_NOT_EXECUTABLE\` | No matching generated static executor exists, or a grouped formula needs an operation ID. |
| \`FORMULA_NOT_VALIDATED\` | The formula is pending validation and its registration does not permit execution. |
| \`RESOURCE_LIMIT_EXCEEDED\` | A request, calculation, serialization, concurrency, or execution limit was exceeded. |
| \`DEPENDENCY_ERROR\` | An upstream SDK or isolated worker operation failed. |
| \`INTERNAL_ERROR\` | An unexpected internal error occurred. Details are withheld. |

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

## Transports

### STDIO (default)

STDIO lets an MCP desktop client launch the server as a local process. It does not open a network listener or require an endpoint URL. Use this transport for ChatGPT Desktop and other desktop MCP clients.

### Streamable HTTP (optional)

Set \`MCP_TRANSPORT=http\` to enable the HTTP listener. Its default local endpoint is \`http://127.0.0.1:8080/mcp\`.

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
| \`NODE_ENV\` | \`development\` | Runtime mode. |
| \`PORT\` | \`8080\` | HTTP listening port. |
| \`HOST\` | \`127.0.0.1\` | HTTP bind address. |
| \`MCP_TRANSPORT\` | \`stdio\` | \`stdio\` (default) or \`http\`. |
| \`MCP_ENDPOINT_PATH\` | \`/mcp\` | MCP HTTP endpoint path. |
| \`MCP_ALLOWED_HOSTS\` | Local Host values derived from \`PORT\` | Exact Host header allowlist for HTTP. |
| \`MCP_ALLOWED_ORIGINS\` | Local HTTP Origins derived from \`PORT\` | Exact Origin allowlist for HTTP. |
| \`MAX_REQUEST_BYTES\` | \`65536\` | HTTP body limit. |
| \`REQUEST_TIMEOUT_MS\` | \`30000\` | HTTP request timeout. |
| \`RATE_LIMIT_WINDOW_MS\` | \`60000\` | Rate-limit window. |
| \`RATE_LIMIT_MAX_REQUESTS\` | \`120\` | Requests per window and rate-limit identity. |
| \`MCP_CLIENT_IP_HEADER\` | Empty (direct peer) | Optional trusted reverse-proxy header containing one IP address. |
| \`LOG_LEVEL\` | \`info\` | Structured log threshold. |

The rate limiter is in-memory and per process. By default it uses the direct socket peer and never reads X-Forwarded-For. When \`MCP_CLIENT_IP_HEADER\` is configured, it uses only that named header and rejects missing or invalid values. This setting is safe only behind a trusted ingress layer that overwrites the header and prevents direct service access.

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
