# QuantiFi MCP

[![Developed by Zelijah](https://img.shields.io/badge/Developed%20by-Zelijah-red?logo=github&logoColor=white&style=for-the-badge)](https://thezelijah.world) ![GitHub Sponsors](https://img.shields.io/github/sponsors/jedlsf?style=for-the-badge&label=Sponsors&link=https%3A%2F%2Fgithub.com%2Fsponsors%2Fjedlsf)

![npm](https://img.shields.io/npm/v/@thezelijah/quanti-fi) ![npm downloads](https://img.shields.io/npm/dm/@thezelijah/quanti-fi) [![Socket Badge](https://badge.socket.dev/npm/package/@thezelijah/quanti-fi)](https://badge.socket.dev/npm/package/@thezelijah/quanti-fi) [![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0) ![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)

**Financial Intelligence & Mathematical Computation**

QuantiFi MCP is a stateless Model Context Protocol server that exposes formula discovery and a curated calculation capability from the QuantiFi SDK to ChatGPT and other MCP-compatible clients.

It is an integration layer, not another formula engine. QuantiFi remains the source of truth for formula definitions, implementation status, validation status, input/output metadata, and numerical behavior.

## Current capabilities

| Tool                       | Purpose                                                                           |
| -------------------------- | --------------------------------------------------------------------------------- |
| quanti_fi_get_info         | Server, SDK, catalogue schema, and active capability information.                 |
| quanti_fi_list_domains     | List financial domains, mathematical foundations, and cross-cutting capabilities. |
| quanti_fi_search_formulas  | Search implemented formula metadata by query and optional domain.                 |
| quanti_fi_describe_formula | Retrieve the canonical descriptor for one implemented formula ID.                 |
| quanti_fi_calculate        | Execute one of four explicitly registered BasicFinance scalar formulas.           |

### Initial calculation coverage

The first execution surface is deliberately narrow:

| Formula ID           | QuantiFi method               | Inputs                               |
| -------------------- | ----------------------------- | ------------------------------------ |
| BF.CAGR              | BasicFinance.cagr             | beginningValue, endingValue, periods |
| BF.PERCENTAGE_CHANGE | BasicFinance.percentageChange | previous, current                    |
| BF.RATIO             | BasicFinance.ratio            | numerator, denominator               |
| BF.DISCOUNT_FACTOR   | BasicFinance.discountFactor   | ratePerPeriod, periods               |

All scalar inputs are finite decimal strings. JSON numbers are rejected. Results are serialized through the Phase 4 Decimal-safe boundary.

**Discovery is broader than execution.** Implemented formulas that are not present in the static executor registry remain discoverable but are not callable through quanti_fi_calculate. Formula metadata never generates executable handlers.

The four initial formulas currently carry upstream validationStatus pending. Each is explicitly opted in by its own registration with a documented review rationale. Every successful result returns the upstream validation status and a notice that independent validation remains pending. This is not an upstream validation claim.

## Product principles

- **QuantiFi owns formulas and metadata.** MCP does not maintain a second formula catalogue.
- **Discover before execution.** Clients can inspect stable IDs, input/output types, assumptions, and validation states.
- **Fail closed.** This release accepts catalogue schema 1.0.0; unknown schema versions prevent startup.
- **Static authorization.** Only manually registered, statically imported operations can execute.
- **Honest coverage.** Implemented and validated states remain separate. Non-implemented formulas are not exposed by discovery tools.
- **Precision is correctness.** Decimal, MajikMoney, BigInt, date, and unit adapters preserve their wire semantics without routing financial amounts through JavaScript number.
- **Bound every boundary.** HTTP request bytes, normalized calculation inputs, process-wide concurrency, worker deadline, worker V8 old-space, aggregate output, Host/Origin validation, and rate limits are enforced.
- **Stateless by default.** No calculation inputs or outputs are persisted.

## Technology

TypeScript ESM, strict compiler settings, official MCP TypeScript SDK v2, Streamable HTTP, local stdio, Zod 4, Vitest, published QuantiFi 0.2.0, and MajikMoney 2.2.0. The QuantiFi Commander CLI is a separate developer interface; the MCP server calls public SDK APIs directly and does not spawn CLI processes.

## Run locally

Use Node.js ^22.12.0 || ^24.0.0 || >=26.0.0.

~~~powershell
npm install
npm run check
npm run build
npm start
~~~

The default HTTP endpoint is http://127.0.0.1:8080/mcp. The liveness endpoint is GET /healthz; readiness is GET /readyz.

For a local stdio server:

~~~powershell
$env:MCP_TRANSPORT = "stdio"
npm start
~~~

### HTTP configuration

The example environment file includes these controls:

| Variable                |                                  Default | Purpose                                                                 |
| ----------------------- | ---------------------------------------: | ----------------------------------------------------------------------- |
| HOST                    |                                127.0.0.1 | HTTP bind address.                                                      |
| PORT                    |                                     8080 | HTTP port; Cloud Run injects PORT at runtime.                           |
| MCP_ENDPOINT_PATH       |                                     /mcp | MCP endpoint path.                                                      |
| MCP_ALLOWED_HOSTS       |  Local Host values derived from the port | Exact Host header allowlist, including a port when present.             |
| MCP_ALLOWED_ORIGINS     | Local HTTP Origins derived from the port | Exact Origin allowlist. Requests without an Origin header are accepted. |
| MAX_REQUEST_BYTES       |                                    65536 | Maximum HTTP request body size.                                         |
| REQUEST_TIMEOUT_MS      |                                    30000 | Node HTTP request timeout.                                              |
| RATE_LIMIT_WINDOW_MS    |                                    60000 | Fixed rate-limit window.                                                |
| RATE_LIMIT_MAX_REQUESTS |                                      120 | Requests per window and direct socket peer.                             |
| LOG_LEVEL               |                                     info | Minimum severity for structured HTTP request logs.                      |

Calculation budgets are fixed in reviewed server code, not supplied by an MCP caller or environment variable:

| Limit                                    |         Value |
| ---------------------------------------- | ------------: |
| Normalized input JSON                    |  16,384 bytes |
| Concurrent calculations per Node process |             4 |
| Parent-enforced execution deadline       |      2,500 ms |
| Aggregate serialized output              | 131,072 bytes |
| Worker V8 old-space                      |        64 MiB |

The 64 MiB setting limits V8 old-space only. It is not a total process RSS, native-memory, or operating-system quota. Cloud Run/container CPU and memory limits remain deployment responsibilities.

For a public deployment, set HOST=0.0.0.0 and supply the exact service Host value in MCP_ALLOWED_HOSTS. Add permitted browser/client Origins to MCP_ALLOWED_ORIGINS. Do not rely on forwarded IP headers; this implementation uses the direct socket peer for the in-memory rate limit.

## Container and Cloud Run staging

The repository includes a multi-stage Dockerfile and a private-by-default Cloud Run staging workflow.

Build a local image:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:local .
docker run --rm -p 8080:8080 -e HOST=0.0.0.0 -e MCP_ALLOWED_HOSTS=127.0.0.1:8080 quanti-fi-mcp:local
~~~

In another terminal, run the container smoke test:

~~~powershell
$env:MCP_SMOKE_URL = "http://127.0.0.1:8080"
node scripts/mcp-smoke-test.mjs
~~~

To deploy a private staging service, authenticate Docker and gcloud first, then run:

~~~powershell
.scriptsdeploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

The script creates the Artifact Registry Docker repository if it is absent, builds an image tagged with the current Git commit, deploys the service without unauthenticated access, updates the Host allowlist to the generated Cloud Run hostname, and runs the MCP protocol/calculation smoke test using an identity token. Use -AllowedOrigins to supply exact browser origins. Use -NodeImage with a digest-pinned image for an immutable production base.

The Cloud Run template uses one vCPU, 1 GiB memory, concurrency four, up to five instances, and a 60-second request timeout. It configures /readyz as the startup probe and /healthz as the liveness probe. The service remains IAM-authenticated. No public invoker binding is created.

The deployment script requires a configured Google Cloud project, billing, enabled Cloud Run and Artifact Registry APIs, suitable IAM permissions, Docker, and an active gcloud login. A staging environment has not been deployed by this repository change. See the [deployment runbook](docs/architecture/DEPLOYMENT.md), [Cloud Run operations guide](deploy/cloud-run/OPERATIONS.md), and [Phase 7–8 verification checklist](docs/verification/PHASE_7_8_VERIFICATION.md).

## Architecture

~~~text
MCP client
   |
   +-- Streamable HTTP (/mcp)
   +-- stdio
         |
         v
MCP server: four discovery tools + one calculate tool
         |
         +-- Catalogue service -> QuantiFi catalogue adapter
         |
         +-- Calculation service -> static formula registry
                                      |
                                      v
                            Parent process supervisor
                                      | JSON IPC
                                      v
                            One child process per call
                                      |
                                      v
                            Static QuantiFi adapter
                                      |
                                      v
                            Published QuantiFi SDK
~~~

The QuantiFi adapter is the only runtime import boundary for QuantiFi; the money adapter is the only runtime import boundary for MajikMoney. Registry entries are trusted code and are never generated from catalogue metadata. Stateless HTTP creates a fresh MCP server/transport per request but shares one calculation service and a process-wide execution gate.

## Documentation

- [API Reference](API_REFERENCE.md)
- [Agent Instructions](AGENTS.md)
- [Masterplan](MASTERPLAN.md)
- [Roadmap](ROADMAP.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Documentation Index](docs/README.md)
- [Architecture and exact folder map](docs/architecture/OVERVIEW.md)
- [Client and MCP Inspector examples](docs/CLIENT_EXAMPLES.md)
- [Deployment architecture](docs/architecture/DEPLOYMENT.md)
- [Cloud Run operations guide](deploy/cloud-run/OPERATIONS.md)
- [Phase 4 Verification Checklist](docs/verification/PHASE_4_VERIFICATION.md)
- [Phase 6 Verification Checklist](docs/verification/PHASE_6_VERIFICATION.md)
- [Phase 7–8 Verification Checklist](docs/verification/PHASE_7_8_VERIFICATION.md)
- [ADR 0007 — Isolated Calculation Processes](docs/adr/0007-isolated-calculation-processes.md)
- [ADR 0008 — Cloud Run Container Deployment](docs/adr/0008-cloud-run-container-deployment.md)

## Upstream dependency

- SDK repository: https://github.com/jedlsf/quanti-fi
- Package: @thezelijah/quanti-fi@0.2.0
- Catalogue schema: 1.0.0
- CLI reference: https://github.com/jedlsf/quanti-fi/blob/main/CLI_README.md

## Exclusions

Unregistered formulas, iterative solvers, Monte Carlo and optimization workloads, live market data, brokerage, trading, payment processing, custody, accounting ledgers, automatic tax/accounting policy selection, professional advice, user accounts, and persistence remain outside this calculation surface. The Phase 6 V8 heap cap does not replace operating-system/container CPU and memory quotas; those are required during deployment.

## Verification status

Phase 4, Phase 5, and Phase 6 local verification remain open until fresh typecheck, test, build, and full-check output has been recorded in their checklists. Phase 7 local protocol tests are included in PR #6 but still require a fresh npm run check. Phase 8 container build and Cloud Run staging deployment/smoke evidence also remain pending. A merged implementation or open pull request is not proof that these gates passed.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md) for the development setup and pull-request process. Please report security vulnerabilities using the private process in [SECURITY.md](./SECURITY.md), not a public issue.

---

## License

QuantiFi is distributed under the [Apache License 2.0](LICENSE).

---

## Author

Developed by **Josef Elijah Fabian (Zelijah)** | [Majikah Solutions OPC](https://majikah.solutions/about)

- **Developer**: [Josef Elijah Fabian](https://github.com/jedlsf)
- **GitHub**: [https://github.com/jedlsf](https://github.com/jedlsf)
- **Project Repository**: [https://github.com/jedlsf/quanti-fi-mcp](https://github.com/jedlsf/quanti-fi-mcp)

---

## Contact

- **Business Email**: [business@majikah.solutions](mailto:business@majikah.solutions)
- **Official Website**: [https://www.thezelijah.world](https://www.thezelijah.world)
- **Majikah Ecosystem**: [https://majikah.solutions](https://majikah.solutions)
