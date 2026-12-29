# QuantiFi MCP — Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Design, architecture, repository scaffold and Vitest foundation | In progress — this PR |
| 1 | Upstream QuantiFi formula catalogue | Planned — separate QuantiFi PR |
| 2 | MCP server factory and Streamable HTTP / stdio transports | Planned |
| 3 | Catalogue adapter, compatibility checks and discovery | Planned |
| 4 | Precision-safe adapters and explicit executor registry | Planned |
| 5 | All-domain tool registration and calculation execution | Planned |
| 6 | Security limits, rate controls and adversarial coverage | Planned |
| 7 | MCP end-to-end tests and developer documentation | Planned |
| 8 | Cloud Run container and staging deployment | Planned |
| 9 | Public ChatGPT plugin connection and release | Planned |

## Phase 0 — Design and scaffold

Deliver product design, architecture decisions, exact folder structure, root docs and agent guidance, strict TypeScript configuration, Vitest configuration, environment parsing and typed integration errors.

Acceptance: architecture and exclusions are explicit; Vitest is configured; initial unit tests exist; no non-implemented MCP tool or calculation is advertised.

## Phase 1 — Upstream formula catalogue

Deliver stable IDs, serializable descriptors, semantic input/output metadata, assumptions, conventions, statuses, public package export, JSDoc and catalogue consistency tests in the QuantiFi repository.

Acceptance: every executable public formula is represented or explicitly excluded; IDs are unique; planned/deferred formulas cannot be executed; public docs cover the API.

## Phase 2 — MCP server and transports

Deliver server factory, protocol lifecycle, Streamable HTTP endpoint, local stdio transport, bounded request handling and graceful shutdown.

## Phase 3 — Formula discovery

Deliver domain listing, search, describe application services backed exclusively by QuantiFi metadata and compatibility contract tests.

## Phase 4 — Typed adapters

Deliver Decimal, MajikMoney, BigInt, date, unit and structured-model adapters plus explicit formula executors.

## Phase 5 — Tool implementation

Deliver stable MCP schemas and handlers, coverage reporting, and representative cross-domain parity tests.

## Phase 6 — Security hardening

Deliver body/depth/collection limits, rate limiting, concurrency limits, deadlines, redaction, stable errors and adversarial tests.

## Phase 7 — E2E and docs

Deliver protocol-level tests, MCP Inspector instructions, examples and API reference finalization.

## Phase 8 — Deployment

Deliver Docker image, Cloud Run configuration, health checks, staging smoke tests, monitoring and rollback.

## Phase 9 — Public plugin

Deliver verified endpoint, ChatGPT connection metadata, listing materials, privacy and support docs, and publication review.

Roadmap status is not proof of implementation. Only current code, tests and published upstream metadata establish supported capability.
