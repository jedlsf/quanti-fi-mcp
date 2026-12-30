# QuantiFi MCP — Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Design, architecture, repository scaffold and Vitest foundation | Complete — merged PR #1 |
| 1 | Upstream QuantiFi formula catalogue | Complete — QuantiFi 0.2.0 |
| 2 | MCP server factory and Streamable HTTP / stdio transports | Complete — merged PR #2 |
| 3 | Catalogue adapter, compatibility checks and discovery | Complete — merged PR #2 |
| 4 | Precision-safe adapters and explicit executor registry foundation | Implementation merged PR #3 — verification pending |
| 5 | Calculation tool and typed execution | Implementation merged PR #4 — verification pending |
| 6 | Security hardening, resource isolation and adversarial coverage | Merged PR #5 — verification pending |
| 7 | Protocol-level end-to-end tests and developer documentation | Implementation in consolidated PR #6 — verification pending |
| 8 | Container, Cloud Run staging deployment and operations | Implementation in consolidated PR #6 — staging verification pending |
| 9 | Public ChatGPT connection and release | Planned |

## Phase 0 — Design and scaffold

Delivered product design, architecture decisions, exact folder structure and root documentation; strict TypeScript configuration; Vitest foundation; validated environment parsing; and typed integration errors.

## Phase 1 — Upstream formula catalogue

Delivered in QuantiFi 0.2.0. The published SDK exposes the immutable formula catalogue through the @thezelijah/quanti-fi/catalog subpath, including stable formula IDs, domain taxonomy, semantic input/output metadata, public API references, implementation/validation states, and schema version 1.0.0.

## Phases 2–3 — MCP server and discovery

Merged PR #2 delivered the MCP server factory, four read-only discovery tools, stateless Streamable HTTP and local stdio, health endpoint, QuantiFi catalogue adapter, schema compatibility gate, implemented-formula search and exact descriptor retrieval. HTTP request-size, Host/Origin, timeout, and rate controls are enforced.

## Phase 4 — Typed adapters and registry foundation

Merged PR #3 delivered:
- QuantiFi Decimal serialization and reconstruction through the public SDK numeric API, using bounded decimal strings only.
- MajikMoney serialization and reconstruction through its public API, using exact minor-unit strings and explicit ISO currency codes.
- Canonical BigInt base-10 string conversion with length limits.
- DateOnly calendar validation and timezone-qualified ISO date-time conversion without sub-millisecond truncation.
- UnitDefinition and Quantity wire adapters using public QuantiFi constructors, dimensions, decimal coefficients, and affine consistency checks.
- A bounded recursive MCP result serializer.
- A static exact formula-ID registry and typed parser/executor wrapper, empty by default in Phase 4.

**Verification remains open.** Record npm run typecheck, npm test, npm run build, and npm run check in docs/verification/PHASE_4_VERIFICATION.md before marking Phase 4 verified.

## Phase 5 — Calculation tool and typed execution

Merged PR #4 delivered one quanti_fi_calculate tool, not one tool per formula. Every executor is explicitly registered in trusted application code with a stable formula ID, exact public SDK operation identity, ordered required parameter names, a strict formula-specific Zod parser, a statically imported QuantiFi handler, and an explicit validation policy.

The first four operations are BF.CAGR, BF.PERCENTAGE_CHANGE, BF.RATIO, and BF.DISCOUNT_FACTOR. They accept decimal strings only. The runtime checks implementation state, direct compatibility, exact mapping, API identity, return/input wire compatibility, and parameter order before execution. Pending validation requires individual opt-in with a review rationale and is disclosed in every result.

Phase 5 initially introduced 16 KiB inputs, four concurrent executions, a post-completion elapsed check, and Phase 4 serializer limits. The post-completion check could not preempt synchronous CPU work; Phase 6 replaces it with process isolation and a parent-enforced deadline.

**Verification remains open.** Fresh local typecheck, test, build, and full-check output must be recorded before marking Phase 5 verified.

## Phase 6 — Security hardening and resource isolation

Merged PR #5 delivered:
- One fresh Node child process per calculation and a strict JSON IPC request containing only formula ID and normalized inputs.
- Static formula-ID lookup in the trusted default executor registry; no dynamic module or member selection.
- A parent-enforced 2,500 ms wall-clock deadline including worker startup, with hard termination on timeout.
- A 64 MiB V8 old-space setting per worker and a 131,072-byte aggregate serialized output limit.
- A process-wide four-calculation admission gate shared across service instances and stateless HTTP requests.
- A 16,384-byte normalized input limit.
- An allowlisted worker environment, ignored stdout/stderr, strict IPC envelopes, and stable error-code redaction.
- Adversarial tests for timeout termination, malformed IPC, oversized output, and diagnostic suppression.

The V8 old-space setting is not a total RSS/native-memory limit. Operating-system and container resource quotas remain a deployment-phase responsibility. The four initial formulas remain the only enabled operations; Phase 6 does not expand formula coverage.

**Verification remains open.** Record fresh typecheck, test, build, and full-check output in docs/verification/PHASE_6_VERIFICATION.md.

## Phase 7 — Protocol end-to-end and developer experience

The consolidated PR #6 adds:
- Real Streamable HTTP JSON-RPC integration coverage for initialize, tools/list, and tools/call across separate stateless requests.
- Assertions for the complete five-tool surface and the server-info tool result.
- Health/readiness and drain-state integration coverage.
- MCP Inspector setup steps for local stdio and remote Streamable HTTP.
- A typed TypeScript MCP client example and practical protocol notes.
- API, transport, testing, and security documentation aligned with the implemented contracts.

The integration test deliberately exercises independent request/response exchanges rather than relying only on HTTP status codes. The service remains sessionless and creates a new MCP server/transport pair per request.

**Verification remains open.** Run npm run check and complete the Phase 7–8 checklist before treating this phase as verified.

## Phase 8 — Container and Cloud Run staging operations

The consolidated PR #6 adds:
- A multi-stage Node 24 Alpine Dockerfile, non-root runtime user, production-only dependencies, image health check, and Docker build context exclusions.
- A Cloud Run service YAML template with one vCPU, 1 GiB memory, concurrency four, maximum five instances, and a 60-second request timeout.
- Startup and liveness probes at /readyz and /healthz.
- A Windows PowerShell deployment script that builds and pushes an immutable commit-tagged image, provisions an Artifact Registry repository when needed, deploys an IAM-authenticated staging service, pins its allowed Host value, and runs a real MCP smoke test.
- A staging smoke test that checks health/readiness, MCP initialization, tools/list, a discovery call, and a calculation call.
- Structured HTTP request logs containing only an opaque request ID, method, route class, status, and duration.
- A shutdown sequence that marks the server not-ready, closes idle connections, drains active requests, and force-closes remaining connections before the Cloud Run shutdown deadline.
- Deployment, monitoring, IAM, resource-limit, and rollback documentation.

The Cloud Run service is private by default. No public invoker binding is created. The service YAML is a template and requires project, region, image, and host substitution. A real staging deployment requires a configured Google Cloud project, enabled APIs, billing, IAM permissions, Docker, and authenticated gcloud access.

**Staging verification remains pending.** The repository contains the deployment and smoke-test workflow; no Cloud Run service has been deployed by this change.

## Phase 9 — Public release

Deliver a verified endpoint, reviewed ChatGPT connection metadata, listing materials, privacy/support documentation, public-access decision, and publication review. Phase 9 must decide the public authentication and abuse-control model explicitly; Phase 8 intentionally keeps staging IAM-authenticated.

Roadmap status is not proof of passing verification. Only merged code, fresh passing checks, completed staging smoke evidence, and published upstream metadata establish supported capabilities.
