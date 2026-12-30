# Repository Structure

This is the authoritative folder map. New files must have one clear owner.

```text
quanti-fi-mcp/
├── .github/PULL_REQUEST_TEMPLATE.md
├── deployment/cloud-run/
├── docs/
│   ├── adr/
│   ├── architecture/
│   └── superpowers/
│       ├── specs/
│       └── plans/
├── skills/quanti-fi-assistant/SKILL.md
├── src/
│   ├── adapters/
│   │   ├── money/index.ts + README.md
│   │   ├── quanti-fi/catalog.ts + values.ts + README.md
│   │   └── serialization/index.ts + README.md
│   ├── application/
│   │   ├── catalog/catalog-port.ts
│   │   ├── catalog/catalog-service.ts
│   │   └── services/
│   ├── config/
│   │   ├── env.ts
│   │   └── version.ts
│   ├── core/
│   │   ├── errors/
│   │   └── types/
│   ├── observability/
│   ├── registry/executor-registry.ts + README.md
│   ├── security/
│   │   ├── rate-limiter.ts
│   │   └── request-body.ts
│   ├── server/
│   │   ├── create-server.ts
│   │   ├── tools/catalog-tools.ts
│   │   └── transport/
│   │       ├── http.ts
│   │       └── stdio.ts
│   ├── index.ts
│   └── main.ts
└── tests/
    ├── contract/
    ├── fixtures/catalog.ts
    ├── integration/http-transport.test.ts
    ├── security/
    └── unit/
        ├── adapters/
        ├── registry/
        ├── application/catalog/catalog-service.test.ts
        ├── config/env.test.ts
        ├── core/errors/
        ├── security/
        └── server/catalog-tools.test.ts
```

## Ownership

| Path | Responsibility |
|---|---|
| core/types | Transport-neutral JSON and shared primitive types. |
| core/errors | Stable integration errors. |
| config | Runtime configuration and package/catalogue contract versions. |
| adapters/quanti-fi | The only layer that imports public QuantiFi package exports; owns catalogue and Decimal/date/unit/quantity adapters. |
| adapters/money | The only layer that imports MajikMoney and owns exact minor-unit conversion. |
| adapters/serialization | Bounded recursive JSON-safe result conversion and BigInt wire handling. |
| application/catalog | Application-owned catalogue port, compatibility checks and read-only discovery use cases. |
| application/services | Future calculation workflows. |
| registry | Explicit typed formula-ID-to-executor registry; empty by default and never a second catalogue. |
| server/tools | MCP schemas and thin tool handlers. |
| server/transport | Stateless Streamable HTTP and local stdio lifecycle. |
| security | Request-body limits, Host/Origin guards, rate controls and future execution limits. |
| observability | Health and aggregate operational telemetry. |
| tests/unit | Isolated fast tests. |
| tests/integration | Server/transport behavior. |
| tests/contract | Upstream catalogue and MCP contract compatibility. |
| tests/security | Limits, redaction and abuse controls. |
| tests/adversarial | Hostile-input regression cases. |

Dependency direction: transport → tools → application → ports/adapters → public QuantiFi catalogue API. Core types and errors remain independent. Only `src/adapters/quanti-fi` may import QuantiFi; only `src/adapters/money` may import MajikMoney; only `src/adapters/serialization` owns generic JSON result serialization. No internal QuantiFi imports.

Planned folders without implementations remain clearly marked by README or `.gitkeep`; they do not imply executable behavior.
