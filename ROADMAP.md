# QuantiFi MCP — Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Design, architecture, repository scaffold and Vitest foundation | Complete — merged PR #1 |
| 1 | Upstream QuantiFi formula catalogue | Complete — QuantiFi 0.2.0 |
| 2 | MCP server factory and Streamable HTTP / stdio transports | Complete — merged PR #2 |
| 3 | Catalogue adapter, compatibility checks and discovery | Complete — merged PR #2 |
| 4 | Precision-safe adapters and explicit executor registry foundation | Implementation merged — verification pending |
| 5 | Calculation tool and typed execution | Implemented on feature branch — verification pending |
| 6 | Security hardening, resource isolation and adversarial coverage | Planned |
| 7 | Protocol-level end-to-end tests and developer documentation | Planned |
| 8 | Cloud Run container and staging deployment | Planned |
| 9 | Public ChatGPT connection and release | Planned |

## Phase 0 — Design and scaffold

Delivered product design, architecture decisions, exact folder structure, root documentation and agent guidance, strict TypeScript configuration, Vitest configuration, environment parsing and typed integration errors.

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

**Verification remains open.** The merged PR did not include fresh command output. Record npm run typecheck, npm test, npm run build, and npm run check in docs/verification/PHASE_4_VERIFICATION.md before marking Phase 4 fully verified.

## Phase 5 — Calculation tool and typed execution

The feature branch adds one quanti_fi_calculate tool, not one tool per formula. Every executor is explicitly registered in trusted application code with:
- a stable formula ID;
- exact public SDK operation identity;
- ordered required parameter names;
- a strict formula-specific Zod parser;
- a statically imported QuantiFi handler;
- an explicit validation policy.

The first four operations are BF.CAGR, BF.PERCENTAGE_CHANGE, BF.RATIO, and BF.DISCOUNT_FACTOR. They accept Decimal strings only. The runtime checks implementation state, direct compatibility, exact mapping, API identity, return/input wire compatibility, and parameter order before execution. Pending validation requires individual opt-in with a review rationale and is disclosed in every result.

Resource controls currently include 16 KiB input, four concurrent executions, a 2.5-second post-completion elapsed budget, and Phase 4 serializer limits. This elapsed check does not preempt synchronous CPU work; expensive operations remain excluded pending worker/process isolation.

Focused and full verification are still pending.

## Phase 6 — Security hardening

Expand request/input/depth/collection controls, bounded concurrency, true execution isolation for expensive synchronous methods, deadlines, error redaction, dependency review, and adversarial suites for the calculation surface.

## Phase 7 — End-to-end and docs

Deliver MCP Inspector instructions, protocol-level tool discovery/call tests, realistic client examples, and complete API documentation.

## Phase 8 — Deployment

Deliver the Docker image, Cloud Run configuration, health checks, staging smoke tests, monitoring, and rollback procedures.

## Phase 9 — Public release

Deliver a verified endpoint, ChatGPT connection metadata, listing materials, privacy/support docs, and publication review.

Roadmap status is not proof of passing verification. Only merged code, fresh passing checks, and published upstream metadata establish supported capabilities.
