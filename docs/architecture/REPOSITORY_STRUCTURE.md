# Repository Structure

This is the authoritative folder map. New files must have one clear owner.

quanti-fi-mcp/
- .github/PULL_REQUEST_TEMPLATE.md
- deployment/cloud-run/.gitkeep
- docs/README.md
- docs/adr/ (three accepted architecture decisions)
- docs/architecture/ (overview, structure, formula catalogue, tools, security, testing, deployment)
- docs/superpowers/specs/2026-12-30-quanti-fi-mcp-design.md
- docs/superpowers/plans/2026-12-30-quanti-fi-mcp-architecture.md
- skills/quanti-fi-assistant/SKILL.md
- src/adapters/{money,quanti-fi,serialization}/README.md
- src/application/README.md
- src/application/{catalog,services}/.gitkeep
- src/config/env.ts
- src/core/errors/{error-codes.ts,quanti-fi-mcp-error.ts,index.ts}
- src/core/types/{json.ts,index.ts}
- src/observability/README.md
- src/registry/README.md
- src/security/README.md
- src/server/README.md
- src/server/{tools,transport}/.gitkeep
- src/index.ts
- tests/README.md
- tests/fixtures/.gitkeep
- tests/integration/.gitkeep
- tests/contract/.gitkeep
- tests/security/.gitkeep
- tests/adversarial/.gitkeep
- tests/unit/config/env.test.ts
- tests/unit/core/errors/quanti-fi-mcp-error.test.ts
- root documentation, package, TypeScript, Vitest and environment files

## Ownership

| Path | Responsibility |
|---|---|
| core/types | Transport-neutral shared types. |
| core/errors | Stable integration errors. |
| config | Environment parsing and immutable runtime config. |
| adapters/quanti-fi | Public SDK imports and QuantiFi conversions. |
| adapters/money | MajikMoney construction and serialization. |
| adapters/serialization | JSON-safe result conversion. |
| application/catalog | Formula discovery and description use cases. |
| application/services | Calculation workflows. |
| registry | Explicit formula-ID-to-adapter mapping. |
| server/tools | MCP schemas and thin handlers. |
| server/transport | HTTP and stdio wiring. |
| security | Limits, rate controls and redaction. |
| observability | Health and aggregate operational telemetry. |
| tests/unit | Isolated fast tests. |
| tests/integration | Application-to-SDK tests. |
| tests/contract | MCP and upstream catalogue compatibility. |
| tests/security | Limits, redaction and abuse controls. |
| tests/adversarial | Hostile input regression cases. |

Dependency direction: transport → tools → application → registry/adapters → public QuantiFi APIs. Core types and errors remain independent. Only adapters/quanti-fi may import QuantiFi. No internal QuantiFi imports.

A .gitkeep marks a planned directory; remove it when real implementation is added. Do not add placeholder exports that imply a feature works.
