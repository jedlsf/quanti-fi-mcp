# QuantiFi MCP

[![License](https://img.shields.io/github/license/jedlsf/quanti-fi-mcp)](LICENSE) ![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-43853D) ![MCP](https://img.shields.io/badge/Protocol-MCP-6B5CE7) [![QuantiFi MCP MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/jedlsf/quanti-fi-mcp/badges/score.svg)](https://glama.ai/mcp/servers/jedlsf/quanti-fi-mcp)

[![QuantiFi MCP MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/jedlsf/quanti-fi-mcp/badges/card.svg)](https://glama.ai/mcp/servers/jedlsf/quanti-fi-mcp)

**Explore the QuantiFi formula catalogue and run supported SDK calculations — locally by default.**

QuantiFi MCP connects the published [QuantiFi SDK](https://github.com/jedlsf/quanti-fi) to ChatGPT and other Model Context Protocol clients. It is an integration layer, not a second formula engine: QuantiFi owns the formulas, public API, implementation status, validation status, precision rules, and numerical behavior.

## Local-first by default

The default transport is **stdio**. An MCP desktop client launches QuantiFi MCP as a local process. No public URL, hosted endpoint, Majikah server, GCP project, database, or Redis instance is required.

Requirements: Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`.

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
npm run build
npm start
~~~

When launched by an MCP client, `npm start` speaks MCP over stdin/stdout and remains running for the lifetime of the client process. Do not start it in a separate terminal for the normal stdio workflow.

- [Connect QuantiFi to ChatGPT with Secure MCP Tunnel](docs/CHATGPT_DESKTOP.md) — configure once, then run `npm run tunnel:start`.
- [Installation and developer guide](INSTALLATION_GUIDE.md)

## Connect to ChatGPT with Secure MCP Tunnel

ChatGPT's browser interface cannot launch a local STDIO process directly. For a private local QuantiFi connection, use OpenAI Secure MCP Tunnel. Configure the ignored `.env.tunnel` file with `npm run tunnel:configure`, then run `npm run tunnel:start`. The script builds the server, regenerates the tunnel-client profile, validates it, and starts the foreground tunnel process. See [the Secure MCP Tunnel guide](docs/CHATGPT_DESKTOP.md) for Windows setup and ChatGPT connection steps.

## Optional developer-owned HTTP endpoint

Streamable HTTP remains available when you need an HTTP transport, a custom endpoint, or a hosted deployment. It is opt-in; the default configuration is still stdio.

~~~powershell
$env:MCP_TRANSPORT = "http"
$env:HOST = "127.0.0.1"
npm start
~~~

The local endpoint is `http://127.0.0.1:8080/mcp`. For a developer-owned remote endpoint, terminate HTTPS and enforce authentication at a trusted reverse proxy or API gateway before forwarding to the service. Host/Origin allowlists and the in-memory rate limiter are not authentication. See [Remote HTTP deployment](docs/REMOTE_HTTP.md).

The Dockerfile and Cloud Run manifest explicitly select HTTP, so hosted container deployments remain HTTP-based regardless of the local default.

## Available MCP tools

| Tool | Purpose |
|---|---|
| `quanti_fi_get_info` | Compare full SDK catalogue counts with actual registered execution coverage. |
| `quanti_fi_list_domains` | Browse all financial, mathematical, shared-foundation and cross-cutting domains. |
| `quanti_fi_list_formulas` | Enumerate all formula descriptors and statuses, with exact filters and pagination. |
| `quanti_fi_search_formulas` | Find implemented formulas by concept, ID, description, SDK API or source. |
| `quanti_fi_describe_formula` | Inspect any formula contract, operation IDs, parameter types and limitations. |
| `quanti_fi_calculate` | Execute one implemented operation in the static allowlist. |
| `quanti_fi_calculate_batch` | Execute up to five independent calculations sequentially with per-item results. |

## Calculation coverage

The MCP execution registry is generated from the QuantiFi SDK's machine-readable formula catalogue during typecheck, test, and build. It covers implemented SDK operations with a supported public function/static-method binding and lossless serializable input and return types. Generated calls use static TypeScript imports and direct function/method calls; catalogue values are never interpreted as runtime property paths or code.

The catalogue tools expose every upstream domain and formula descriptor, including planned, in-progress, implemented, and deferred states. The calculator supports decimal strings, MajikMoney wire objects, BigInt strings, ISO date/time strings, QuantiFi units and quantities, enums, arrays, and bounded structured JSON where the SDK catalogue describes those types. Formula groups with multiple SDK operations require the exact `operationId` returned by `quanti_fi_describe_formula`. Batch execution accepts up to five independent requests and returns success or error details per item.

Not every catalogue entry is executable: planned/deferred formulas, unresolved mappings, instance methods, callbacks, opaque classes, and operations needing an adapter not yet implemented remain discovery-only. See [Formula execution and coverage](docs/FORMULA_EXECUTION.md); run `npm run generate:executors` to produce the detailed generated coverage report.

A formula marked implemented is not necessarily independently validated. The original SDK validation status is preserved, and calculations whose status is pending include an explicit notice. The MCP server does not claim accounting-standard compliance, audit assurance, professional certification, or independent validation.

## Security and design

- Formula implementations and metadata remain owned by QuantiFi.
- Every callable SDK operation is statically imported into a generated allowlist.
- Each operation has an explicit catalogue-derived input contract and lossless value adapters.
- No user-controlled dynamic import, reflection-based property dispatch, expression evaluation, or arbitrary code execution is available.
- Each calculation runs in a fresh child process with a hard deadline and bounded output.
- Request, input, output, concurrency, serialization depth, collection size, and string length are bounded.
- Financial decimals and BigInt values are not converted through JavaScript `number`.
- The server is stateless and does not persist calculation history.
- STDIO protocol output is kept separate from diagnostics; never write logs to stdout in stdio mode.

The worker V8 old-space setting is not a total process-memory limit. Hosted deployments must also set container or operating-system CPU and memory limits.

## Development

~~~powershell
npm ci
npm run generate:executors
npm run typecheck
npm test
npm run build
npm run tdqs:lint
# Optional model-based scoring; configure TDQS_BASE_URL, TDQS_API_KEY and TDQS_MODEL first
npm run tdqs:score
~~~

Run `npm run tdqs:lint` after building to run deterministic TDQS checks without a model key. For the full model-based rubric, configure `TDQS_BASE_URL`, `TDQS_API_KEY`, and `TDQS_MODEL`, then run `npm run tdqs:score`. Scores are calibrated to the rubric/model pair; compare before and after with the same provider and model. TDQS checks definitions, not runtime correctness, so it does not replace functional, contract, and security tests.

The generator writes the ignored TypeScript file `src/adapters/quanti-fi/generated-executors.ts` and refreshes the execution coverage report. It is deterministic for a fixed installed SDK catalogue. Run it after updating the QuantiFi SDK dependency.

See [Architecture](docs/ARCHITECTURE.md), [API Reference](API_REFERENCE.md), [Contributing](CONTRIBUTING.md), and [Security Policy](SECURITY.md).

## Hosted deployment

A private Cloud Run staging manifest and a separate public deployment blueprint are included. They are optional infrastructure examples, not prerequisites for using QuantiFi MCP locally. Public deployment requires an operator-owned cloud project, domain/DNS, TLS, ingress protections, and external security review. See [Deployment Guide](docs/DEPLOYMENT.md).
