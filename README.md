# QuantiFi MCP

[![License](https://img.shields.io/github/license/jedlsf/quanti-fi-mcp)](LICENSE)
![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-43853D)
![TypeScript](https://img.shields.io/badge/TypeScript-7-blue)
![MCP](https://img.shields.io/badge/Protocol-MCP-6B5CE7)

**Discover financial formulas. Inspect their assumptions. Run a carefully limited set of calculations.**

QuantiFi MCP connects the published [QuantiFi SDK](https://github.com/jedlsf/quanti-fi) to ChatGPT and other Model Context Protocol (MCP) clients. It provides formula discovery and a small, reviewed calculation interface.

This server is an integration layer, not a second formula engine. QuantiFi remains the source of truth for formula definitions, metadata, implementation and validation status, and numerical behavior.

## What it can do

| Tool | What it does |
|---|---|
| `quanti_fi_get_info` | Shows server, SDK, catalogue, and calculation capability information. |
| `quanti_fi_list_domains` | Lists available financial and mathematical areas. |
| `quanti_fi_search_formulas` | Searches formula descriptions and metadata. |
| `quanti_fi_describe_formula` | Explains one formula using its exact upstream descriptor. |
| `quanti_fi_calculate` | Runs one calculation from the reviewed executor list. |

### Calculations currently enabled

Only these four formulas are registered for execution:

| Formula ID | Operation | Required inputs |
|---|---|---|
| `BF.CAGR` | Compound annual growth rate | `beginningValue`, `endingValue`, `periods` |
| `BF.PERCENTAGE_CHANGE` | Percentage change | `previous`, `current` |
| `BF.RATIO` | Ratio | `numerator`, `denominator` |
| `BF.DISCOUNT_FACTOR` | Discount factor | `ratePerPeriod`, `periods` |

All scalar inputs must be decimal strings. JSON numbers are rejected to avoid silently changing precision.

**Validation notice:** The four formulas currently have upstream `validationStatus: "pending"`. Their individual registrations explicitly allow execution with a documented rationale, and every successful calculation response discloses that independent validation remains pending. This project does not claim that these formulas are independently validated, audited, or certified.

An implemented formula in the catalogue is not automatically executable. Only formulas with an explicit static registration can be run.

## Run locally

Requirements: Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`.

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
npm run build
npm start
~~~

By default, the HTTP server listens at:

~~~text
http://127.0.0.1:8080/mcp
~~~

Check the process:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
~~~

To run as a local stdio server instead:

~~~powershell
$env:MCP_TRANSPORT = "stdio"
npm start
Remove-Item Env:MCP_TRANSPORT
~~~

See the **[Installation Guide](INSTALLATION_GUIDE.md)** for copy-ready MCP client configuration, a TypeScript client example, Inspector instructions, and usage examples.

## Security and design

- QuantiFi owns formulas and formula metadata; this server does not copy or reimplement them.
- Formula execution uses a manually maintained registry with exact formula IDs and statically imported SDK operations.
- Inputs are validated against a strict schema for each registered formula.
- Each calculation runs in a fresh child process. The parent enforces a hard execution deadline and output limit.
- Request size, calculation input, concurrency, serialization depth, output size, and rate limits are bounded.
- Decimal, currency, date, unit, quantity, and BigInt values use explicit wire representations.
- HTTP routes validate Host and Origin values. Operational logs exclude request bodies, financial values, credentials, and stack traces.
- The service is stateless by default and does not store calculation history.

The worker's 64 MiB V8 old-space setting is not a total process-memory limit. Hosted deployments must also set container or operating-system CPU and memory limits.

## Hosted deployment

The repository includes a Dockerfile and a Google Cloud Run deployment workflow for **private, IAM-authenticated staging**. It does not create a public service or grant unauthenticated access. A real staging deployment still requires an operator-owned Google Cloud project and successful smoke testing.

See [Deployment Guide](docs/DEPLOYMENT.md).

## Public plugin publication

This source repository is MCP-server-ready, but it is **not yet a public ChatGPT plugin listing**. The checked-in Cloud Run deployment is private and IAM-authenticated, and no verified public MCP endpoint is included. Do not configure clients with a guessed endpoint or expose the staging service by removing its IAM protection.

Public publication needs a separately reviewed authentication and abuse-control design, a verified HTTPS MCP endpoint, public privacy/terms/support pages, listing assets and publisher details, and the required review materials. The [Plugin Release Guide](docs/PLUGIN_RELEASE.md) records the remaining gates.

## Documentation

- [Installation Guide](INSTALLATION_GUIDE.md)
- [API Reference](API_REFERENCE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Plugin Release](docs/PLUGIN_RELEASE.md)
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Agent Instructions](AGENTS.md)
- [QuantiFi Assistant skill](skills/quanti-fi-assistant/SKILL.md)

## Upstream dependency

- Repository: [jedlsf/quanti-fi](https://github.com/jedlsf/quanti-fi)
- Package: `@thezelijah/quanti-fi@0.2.0`
- Catalogue schema: `1.0.0`
- Currency values: `@thezelijah/majik-money@2.2.0`

## License

Apache License 2.0. See [LICENSE](LICENSE).

## Maintainer

Developed by **Josef Elijah Fabian (Zelijah)** with [Majikah Solutions OPC](https://majikah.solutions).
