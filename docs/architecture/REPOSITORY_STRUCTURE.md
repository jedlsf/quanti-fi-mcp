# Repository Structure

This is the authoritative folder map. New files must have one clear owner.

quanti-fi-mcp/
- .github/PULL_REQUEST_TEMPLATE.md
- deployment/cloud-run/.gitkeep
- docs/README.md
- docs/adr/
  - 0001-mcp-sdk-v2-streamable-http.md
  - 0002-quanti-fi-source-of-truth.md
  - 0003-stateless-precision-safe-boundary.md
- docs/architecture/
  - OVERVIEW.md
  - REPOSITORY_STRUCTURE.md
  - FORMULA_CATALOG_INTEGRATION.md
  - MCP_TOOL_CONTRACTS.md
  - SECURITY_MODEL.md
  - TESTING_STRATEGY.md
  - DEPLOYMENT.md
- docs/superpowers/specs/2026-12-30-quanti-fi-mcp-design.md
- docs/superpowers/plans/2026-12-30-quanti-fi-mcp-architecture.md
- skills/quanti-fi-assistant/SKILL.md
- src/
  - adapters/
    - money/README.md
    - quanti-fi/README.md
    - serialization/README.md
  - application/
    - README.md
    - catalog/.gitkeep
    - services/.gitkeep
  - config/env.ts
  - core/
    - errors/error-codes.ts
    - errors/quanti-fi-mcp-error.ts
    - errors/index.ts
    - types/json.ts
    - types/index.ts
  - observability/README.md
  - registry/README.md
  - security/README.md
  - server/README.md
  - server/tools/.gitkeep
  - server/transport/.gitkeep
  - index.ts
- tests/
  - README.md
  - fixtures/.gitkeep
  - integration/.gitkeep
  - security/.gitkeep
  - unit/config/env.test.ts
  - unit/core/errors/quanti-fi-mcp-error.test.ts
- .env.example
- .gitignore
- AGENTS.md
- API_REFERENCE.md
- CONTRIBUTING.md
- MASTERPLAN.md
- README.md
- ROADMAP.md
- SECURITY.md
- package.json
- tsconfig.json
- vitest.config.ts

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

Dependency direction: transport → tools → application → registry/adapters → public QuantiFi APIs. Core types and errors remain independent.

Only adapters/quanti-fi may import QuantiFi. No internal QuantiFi imports. A .gitkeep marks a planned directory; remove it when real implementation is added. Do not add placeholder exports that imply a feature works.
