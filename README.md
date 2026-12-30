# QuantiFi MCP

**Financial Intelligence & Mathematical Computation**

QuantiFi MCP is a stateless [Model Context Protocol](https://modelcontextprotocol.io/) server that exposes formula discovery and metadata from the [QuantiFi SDK](https://github.com/jedlsf/quanti-fi) to ChatGPT and other MCP-compatible clients.

It is an integration layer, not another formula engine. QuantiFi remains the source of truth for formula definitions, implementation status, validation status, input/output metadata, and numerical behavior.

## Current capabilities

This release phase provides four read-only tools:

| Tool | Purpose |
|---|---|
| `quanti_fi_get_info` | Server, SDK, catalogue schema, and discovery capability information. |
| `quanti_fi_list_domains` | List financial domains, mathematical foundations, and cross-cutting capabilities with implemented-formula counts. |
| `quanti_fi_search_formulas` | Search implemented formula metadata by query and optional domain. |
| `quanti_fi_describe_formula` | Retrieve the canonical descriptor for one implemented formula ID. |

**Calculation execution is not available yet.** The four MCP tools still discover and describe formula contracts only. Phase 4 adds internal, bounded Decimal, MajikMoney, BigInt, date, unit, quantity, and JSON serialization adapters plus an empty-by-default static executor registry. No formula is registered, and no formula is invoked from catalogue metadata.

## Product principles

- **QuantiFi owns formulas and metadata.** MCP does not maintain a second formula catalogue.
- **Discover before execution.** Clients can inspect stable IDs, input/output types, and assumptions.
- **Fail closed.** This release accepts catalogue schema `1.0.0`; unknown schema versions prevent startup.
- **Honest coverage.** Implemented and validated statuses remain separate. Non-implemented formulas are not exposed by the discovery tools.
- **Precision is correctness.** Phase 4 adapters preserve Decimal, MajikMoney, and BigInt wire values without routing financial amounts through JavaScript number.
- **Bound every boundary.** HTTP payload size, request timeout, origin/host validation, and rate limits are enforced.
- **Stateless by default.** No calculation inputs or outputs are persisted.

## Technology

TypeScript ESM, strict compiler settings, official MCP TypeScript SDK v2, Streamable HTTP, local stdio, Zod 4, Vitest, the published `@thezelijah/quanti-fi@0.2.0` package, and `@thezelijah/majik-money@2.2.0`. The QuantiFi Commander CLI is a separate developer interface; the MCP server calls the SDK's public catalogue API directly and does not spawn CLI processes.

## Run locally

Use Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`.

```sh
npm install
cp .env.example .env
npm run check
npm run build
npm start
```

The default HTTP endpoint is `http://127.0.0.1:8080/mcp`. The liveness endpoint is `GET /healthz`.

For a local stdio server:

```sh
MCP_TRANSPORT=stdio npm start
```

On Windows PowerShell:

```powershell
$env:MCP_TRANSPORT = "stdio"
npm start
```

### HTTP configuration

The example environment file includes these controls:

| Variable | Default | Purpose |
|---|---:|---|
| `HOST` | `127.0.0.1` | HTTP bind address. |
| `PORT` | `8080` | HTTP port. |
| `MCP_ENDPOINT_PATH` | `/mcp` | MCP endpoint path. |
| `MCP_ALLOWED_HOSTS` | Local Host values derived from the port | Exact Host header allowlist, including a port when present. |
| `MCP_ALLOWED_ORIGINS` | Local HTTP Origins derived from the port | Exact Origin allowlist. Requests without an Origin header are accepted. |
| `MAX_REQUEST_BYTES` | `65536` | Maximum HTTP request body size. |
| `REQUEST_TIMEOUT_MS` | `30000` | Node HTTP request timeout. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Fixed rate-limit window. |
| `RATE_LIMIT_MAX_REQUESTS` | `120` | Requests per window and direct socket peer. |

For a public deployment, configure `HOST=0.0.0.0` and supply the exact service Host value in `MCP_ALLOWED_HOSTS`. Add permitted browser/client Origins to `MCP_ALLOWED_ORIGINS`. Do not rely on forwarded IP headers; this implementation uses the direct socket peer for the in-memory rate limit.

## Architecture

```text
MCP client
   │
   ├── Streamable HTTP (/mcp)
   └── stdio
        │
        ▼
MCP server and four read-only tool handlers
        │
        ▼
Application catalogue service
        │
        ▼
QuantiFi catalogue adapter
        │
        ▼
@thezelijah/quanti-fi/catalog (schema 1.0.0)
```

The QuantiFi adapter is the only runtime import boundary for QuantiFi; the money adapter is the only runtime import boundary for MajikMoney. The Commander CLI remains independent. The typed executor registry is not connected to MCP tools in this phase.

## Documentation

- [API Reference](API_REFERENCE.md)
- [Agent Instructions](AGENTS.md)
- [Masterplan](MASTERPLAN.md)
- [Roadmap](ROADMAP.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Documentation Index](docs/README.md)
- [Architecture and exact folder map](docs/architecture/REPOSITORY_STRUCTURE.md)

## Upstream dependency

- SDK repository: https://github.com/jedlsf/quanti-fi
- Package: `@thezelijah/quanti-fi@0.2.0`
- Catalogue schema: `1.0.0`
- CLI reference: [QuantiFi CLI](https://github.com/jedlsf/quanti-fi/blob/main/CLI_README.md)

## Scope exclusions

Live market data, brokerage, trading, payment processing, custody, accounting ledgers, automatic tax/accounting policy selection, professional advice, user accounts, calculation execution, and persistence are outside this discovery phase.

## License

Apache-2.0.
