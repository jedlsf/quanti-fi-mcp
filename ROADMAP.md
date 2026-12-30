# QuantiFi MCP — Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Design, architecture, repository scaffold and Vitest foundation | Complete — merged PR #1 |
| 1 | Upstream QuantiFi formula catalogue | Complete — QuantiFi 0.2.0 |
| 2 | MCP server factory and Streamable HTTP / stdio transports | Complete — merged PR #2 |
| 3 | Catalogue adapter, compatibility checks and discovery | Complete — merged PR #2 |
| 4 | Precision-safe adapters and explicit executor registry foundation | Implemented in this PR — verification pending |
| 5 | Calculation tool registration and typed execution | Planned |
| 6 | Security hardening, resource controls and adversarial coverage | Planned |
| 7 | Protocol-level end-to-end tests and developer documentation | Planned |
| 8 | Cloud Run container and staging deployment | Planned |
| 9 | Public ChatGPT connection and release | Planned |

## Phase 0 — Design and scaffold

Delivered product design, architecture decisions, exact folder structure, root documentation and agent guidance, strict TypeScript configuration, Vitest configuration, environment parsing and typed integration errors.

## Phase 1 — Upstream formula catalogue

Delivered in QuantiFi 0.2.0. The published SDK exposes the immutable formula catalogue through `@thezelijah/quanti-fi/catalog`, including stable formula IDs, domain taxonomy, semantic input/output metadata, public API references, implementation/validation states, and schema version `1.0.0`.

## Phases 2–3 — MCP server and discovery

Merged PR #2 delivered:

- MCP server factory and four read-only discovery tools.
- Stateless Streamable HTTP and local stdio transports.
- `GET /healthz` liveness endpoint.
- QuantiFi 0.2.0 public catalogue adapter and schema compatibility gate.
- Domain listing, implemented-formula search and exact descriptor retrieval.
- Request-size limits, Host/Origin allowlists, timeouts and bounded rate limiting.

Acceptance requires the discovery tools, transports, contract tests, and docs to land together. This phase does not provide calculation execution.

## Phase 4 — Typed adapters and registry foundation

This PR delivers:

- QuantiFi Decimal serialization and reconstruction through the public SDK numeric API, using bounded decimal strings only.
- MajikMoney serialization and reconstruction through the public MajikMoney API, using exact minor-unit strings and explicit ISO currency codes.
- Canonical BigInt base-10 string conversion with length limits.
- DateOnly calendar validation and timezone-qualified ISO date-time conversion without sub-millisecond truncation.
- Explicit UnitDefinition and Quantity wire adapters using QuantiFi's public constructors, dimension vectors, decimal coefficients, and affine consistency checks.
- A bounded recursive MCP result serializer for JSON primitives, plain records, arrays, dates, and supported financial/numeric values.
- A static exact formula-ID registry and typed parser/executor wrapper. The registry is empty by default and is never generated from catalogue metadata.

No production formula is registered and no calculation MCP tool is added. Phase 5 owns formula-specific validation, reviewed registrations, parity tests, and the calculation tool.

## Phase 5 — Calculation tools

Deliver a static, typed formula-ID-to-executor registry; formula-specific input validation; a calculation tool; normalized output; direct QuantiFi parity tests; and a clear policy for implemented-but-unvalidated formulae. No reflection or user-controlled method dispatch.

## Phase 6 — Security hardening

Expand body/depth/collection limits, rate controls, bounded concurrency, execution deadlines, error redaction, dependency review, and adversarial suites for the calculation surface.

## Phase 7 — End-to-end and docs

Deliver MCP Inspector instructions, protocol-level tool discovery/call tests, realistic client examples, and complete API documentation.

## Phase 8 — Deployment

Deliver the Docker image, Cloud Run configuration, health checks, staging smoke tests, monitoring, and rollback procedures.

## Phase 9 — Public release

Deliver a verified endpoint, ChatGPT connection metadata, listing materials, privacy/support docs, and publication review.

Roadmap status is not proof of implementation. Only merged code, passing verification, and published upstream metadata establish supported capabilities.
