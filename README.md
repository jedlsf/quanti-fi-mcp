# QuantiFi MCP

**Financial Intelligence & Mathematical Computation**

QuantiFi MCP is a stateless Model Context Protocol server that exposes formula discovery and a curated calculation capability from the QuantiFi SDK to ChatGPT and other MCP-compatible clients.

It is an integration layer, not another formula engine. QuantiFi remains the source of truth for formula definitions, implementation status, validation status, input/output metadata, and numerical behavior.

## Current capabilities

| Tool | Purpose |
|---|---|
| quanti_fi_get_info | Server, SDK, catalogue schema, and active capability information. |
| quanti_fi_list_domains | List financial domains, mathematical foundations, and cross-cutting capabilities. |
| quanti_fi_search_formulas | Search implemented formula metadata by query and optional domain. |
| quanti_fi_describe_formula | Retrieve the canonical descriptor for one implemented formula ID. |
| quanti_fi_calculate | Execute one of four explicitly registered BasicFinance scalar formulas. |

### Initial calculation coverage

The first execution surface is deliberately narrow:

| Formula ID | QuantiFi method | Inputs |
|---|---|---|
| BF.CAGR | BasicFinance.cagr | beginningValue, endingValue, periods |
| BF.PERCENTAGE_CHANGE | BasicFinance.percentageChange | previous, current |
| BF.RATIO | BasicFinance.ratio | numerator, denominator |
| BF.DISCOUNT_FACTOR | BasicFinance.discountFactor | ratePerPeriod, periods |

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

    npm install
    cp .env.example .env
    npm run check
    npm run build
    npm start

The default HTTP endpoint is http://127.0.0.1:8080/mcp. The liveness endpoint is GET /healthz.

For a local stdio server:

    MCP_TRANSPORT=stdio npm start

On Windows PowerShell:

    $env:MCP_TRANSPORT = "stdio"
    npm start

### HTTP configuration

The example environment file includes these controls:

| Variable | Default | Purpose |
|---|---:|---|
| HOST | 127.0.0.1 | HTTP bind address. |
| PORT | 8080 | HTTP port. |
| MCP_ENDPOINT_PATH | /mcp | MCP endpoint path. |
| MCP_ALLOWED_HOSTS | Local Host values derived from the port | Exact Host header allowlist, including a port when present. |
| MCP_ALLOWED_ORIGINS | Local HTTP Origins derived from the port | Exact Origin allowlist. Requests without an Origin header are accepted. |
| MAX_REQUEST_BYTES | 65536 | Maximum HTTP request body size. |
| REQUEST_TIMEOUT_MS | 30000 | Node HTTP request timeout. |
| RATE_LIMIT_WINDOW_MS | 60000 | Fixed rate-limit window. |
| RATE_LIMIT_MAX_REQUESTS | 120 | Requests per window and direct socket peer. |

Calculation budgets are fixed in reviewed server code, not supplied by an MCP caller or environment variable:

| Limit | Value |
|---|---:|
| Normalized input JSON | 16,384 bytes |
| Concurrent calculations per Node process | 4 |
| Parent-enforced execution deadline | 2,500 ms |
| Aggregate serialized output | 131,072 bytes |
| Worker V8 old-space | 64 MiB |

The 64 MiB setting limits V8 old-space only. It is not a total process RSS, native-memory, or operating-system quota. Cloud Run/container CPU and memory limits remain deployment responsibilities.

For a public deployment, configure HOST=0.0.0.0 and supply the exact service Host value in MCP_ALLOWED_HOSTS. Add permitted browser/client Origins to MCP_ALLOWED_ORIGINS. Do not rely on forwarded IP headers; this implementation uses the direct socket peer for the in-memory rate limit.

## Architecture

    MCP client
       │
       ├── Streamable HTTP (/mcp)
       └── stdio
            │
            ▼
    MCP server: four discovery tools + one calculate tool
            │
            ├── Catalogue service → QuantiFi catalogue adapter
            │
            └── Calculation service → static formula registry
                                      │
                                      ▼
                             Parent process supervisor
                                      │ JSON IPC
                                      ▼
                             One child process per call
                                      │
                                      ▼
                             Static QuantiFi adapter
                                      │
                                      ▼
                             Published QuantiFi SDK

The QuantiFi adapter is the only runtime import boundary for QuantiFi; the money adapter is the only runtime import boundary for MajikMoney. Registry entries are trusted code and are never generated from catalogue metadata. Stateless HTTP creates a fresh MCP server/transport per request but shares one calculation service and a process-wide execution gate.

## Documentation

- API Reference
- Agent Instructions
- Masterplan
- Roadmap
- Contributing
- Security
- Documentation Index
- Architecture and exact folder map
- Phase 4 Verification Checklist
- Phase 6 Verification Checklist
- ADR 0007 — Isolated Calculation Processes

## Upstream dependency

- SDK repository: https://github.com/jedlsf/quanti-fi
- Package: @thezelijah/quanti-fi@0.2.0
- Catalogue schema: 1.0.0
- CLI reference: https://github.com/jedlsf/quanti-fi/blob/main/CLI_README.md

## Exclusions

Unregistered formulas, iterative solvers, Monte Carlo and optimization workloads, live market data, brokerage, trading, payment processing, custody, accounting ledgers, automatic tax/accounting policy selection, professional advice, user accounts, and persistence remain outside this calculation surface. The Phase 6 V8 heap cap does not replace operating-system/container CPU and memory quotas; those are required during deployment.

## Verification status

Phase 4, Phase 5, and Phase 6 implementation work is present, but fresh local typecheck, test, and build evidence remains outstanding. See docs/verification/PHASE_4_VERIFICATION.md and docs/verification/PHASE_6_VERIFICATION.md. Do not treat merged code or an open pull request as proof that these commands passed.

## License

Apache-2.0.
