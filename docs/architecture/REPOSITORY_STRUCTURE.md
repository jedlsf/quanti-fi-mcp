# Repository Structure

This is the authoritative folder map. New files must have one clear owner.

~~~text
quanti-fi-mcp/
├── .dockerignore
├── .github/
│   └── PULL_REQUEST_TEMPLATE.md
├── Dockerfile
├── deploy/
│   └── cloud-run/
│       ├── OPERATIONS.md
│       └── service.yaml
├── docs/
│   ├── adr/
│   ├── architecture/
│   ├── superpowers/
│   │   ├── specs/
│   │   └── plans/
│   └── verification/
├── scripts/
│   ├── deploy-cloud-run.ps1
│   └── mcp-smoke-test.mjs
├── skills/
│   └── quanti-fi-assistant/
│       └── SKILL.md
├── src/
│   ├── adapters/
│   │   ├── money/
│   │   ├── quanti-fi/
│   │   └── serialization/
│   ├── application/
│   │   ├── catalog/
│   │   └── execution/
│   ├── config/
│   ├── core/
│   │   ├── errors/
│   │   └── types/
│   ├── observability/
│   │   ├── README.md
│   │   └── structured-log.ts
│   ├── registry/
│   ├── security/
│   ├── server/
│   │   ├── tools/
│   │   └── transport/
│   ├── index.ts
│   └── main.ts
└── tests/
    ├── adversarial/
    ├── contract/
    ├── fixtures/
    ├── integration/
    ├── security/
    └── unit/
        ├── adapters/
        ├── application/
        │   ├── catalog/
        │   └── execution/
        ├── config/
        ├── core/
        ├── observability/
        ├── registry/
        ├── security/
        └── server/
~~~

## Ownership

| Path | Responsibility |
|---|---|
| core/types | Transport-neutral JSON and shared primitive types. |
| core/errors | Stable integration errors. |
| config | Runtime configuration and package/catalogue contract versions. |
| adapters/quanti-fi | The only layer that imports QuantiFi; owns catalogue, Decimal/date/unit/quantity adapters, and statically selected QuantiFi operation calls. |
| adapters/money | The only layer that imports MajikMoney and owns exact minor-unit conversion. |
| adapters/serialization | Bounded recursive JSON-safe result conversion and BigInt wire handling. |
| application/catalog | Application-owned catalogue port, compatibility checks and read-only discovery use cases. |
| application/execution | Formula-specific input parsers, descriptor-to-registration checks, validation policy, execution budgets, and calculation results. |
| registry | Explicit typed formula-ID-to-executor registry; no catalogue-derived registrations. |
| server/tools | MCP schemas and thin tool handlers. |
| server/transport | Stateless Streamable HTTP, probe lifecycle, graceful shutdown integration and local stdio lifecycle. |
| security | Request-body limits, Host/Origin guards, rate controls and isolated-worker controls. |
| observability | Strictly allowlisted operational logs and future aggregate telemetry. |
| scripts | Local/hosted smoke tests and operator deployment automation. |
| deploy/cloud-run | Declarative Cloud Run service template and staging operations runbook. |
| docs | Architecture, decisions, plans, API explanations, and verification evidence. |
| tests/unit | Isolated fast tests, including direct-SDK parity and log-field checks. |
| tests/integration | HTTP/MCP protocol behavior, readiness, Host/Origin and request boundaries. |
| tests/contract | Upstream catalogue and MCP contract compatibility. |
| tests/security | Limits, redaction and abuse controls. |
| tests/adversarial | Hostile-input and worker-process regression cases. |

Dependency direction: transport → tools → application → ports/adapters → public QuantiFi and MajikMoney APIs. Core types and errors remain independent. Only src/adapters/quanti-fi may import QuantiFi; only src/adapters/money may import MajikMoney; only src/adapters/serialization owns generic JSON result serialization.

No internal QuantiFi imports. Formula operations are statically called in the QuantiFi adapter and never resolved from strings at runtime.

Deployment automation is kept outside the application runtime. The Cloud Run manifest and scripts do not introduce another formula source or calculation adapter.
