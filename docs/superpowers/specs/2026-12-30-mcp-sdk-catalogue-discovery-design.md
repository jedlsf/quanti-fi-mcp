# QuantiFi MCP SDK and Catalogue Discovery Design

**Date:** 2026-12-30  
**Status:** Approved for implementation

## Intent

Turn the merged QuantiFi MCP architecture scaffold into a usable, stateless MCP discovery server, consuming the released `@thezelijah/quanti-fi@0.2.0` public API. MCP clients must be able to inspect the canonical domains and formula contracts before any calculation-execution capability is added.

## Goals

- Upgrade the pinned QuantiFi dependency to 0.2.0.
- Consume the machine-readable formula catalogue through documented package exports only.
- Fail closed when the catalogue schema is not exactly the supported 1.0.0 contract.
- Implement `quanti_fi_get_info`, `quanti_fi_list_domains`, `quanti_fi_search_formulas`, and `quanti_fi_describe_formula`.
- Build the official MCP SDK v2 server with stateless Streamable HTTP and local stdio transports.
- Enforce HTTP request body limits, host/origin checks, timeouts, and bounded in-memory rate limiting.
- Keep formula metadata and calculation implementations owned by QuantiFi.
- Add deterministic unit, contract, and transport tests, plus current API and operations documentation.

## Non-goals

- No `quanti_fi_calculate` tool or formula executor registry.
- No reflection, generated method dispatch, dynamic imports, user expressions, or subprocess calls to the QuantiFi Commander CLI.
- No persistence, accounts, market data, brokerage, trading, ledgers, tax-policy inference, or financial advice.
- No Cloud Run deployment or public endpoint publication in this phase.

## Approaches considered

1. **Transport-only milestone:** implement HTTP/stdio and defer discovery. Rejected because the server would have no useful QuantiFi-facing tools despite the upstream catalogue already being released.
2. **Discovery and transport vertical slice (selected):** implement the server lifecycle and all four read-only discovery tools in one PR. This creates a usable MCP service with deterministic boundaries while keeping calculation execution separate.
3. **Delegate discovery to the CLI:** rejected because the CLI is a terminal adapter, not a stable in-process server contract; spawning it adds process, parsing, and output-format failure modes.

## Architecture

- `src/adapters/quanti-fi` is the only layer importing QuantiFi. It adapts the SDK's public `QuantiFi.Catalog` façade and `@thezelijah/quanti-fi/catalog` schema version to an application-owned port.
- `src/application/catalog` validates compatibility and implements list/search/describe use cases. It has no transport or SDK imports.
- `src/server/tools` registers the four tools with strict Zod input schemas and structured JSON results.
- `src/server/transport` owns the Node Streamable HTTP transport and stdio transport.
- `src/security` owns bounded request-body parsing and a fixed-window in-memory rate limiter.
- The HTTP endpoint is stateless: one MCP server/transport pair is created per request, with session IDs disabled.
- The health endpoint is `GET /healthz`; the MCP endpoint defaults to `/mcp`.
- The runtime reports calculation execution as unavailable until a separate reviewed typed executor registry is implemented.

## Compatibility and safety rules

- Require catalogue schema `1.0.0`; do not guess at unknown fields or schema versions.
- QuantiFi package dependency remains pinned exactly to `0.2.0`.
- Implemented status is metadata, not an assertion that MCP can execute the formula. Discovery output must never describe formulae as executable through MCP.
- Use only QuantiFi public exports. Do not import internal `src` or `dist` paths.
- Never serialize financial inputs or calculation outputs in logs; this phase does not accept calculation inputs.
- Do not trust forwarded client IP headers. Apply rate limiting to the direct socket peer until a separately reviewed proxy-trust policy exists.
- Host and origin checks use explicit configurable hostname allowlists; production deployments must configure their service hostname.

## Acceptance criteria

- The four tools are registered with strict input validation and safe error responses.
- The list/search/describe results come directly from the upstream catalogue, not a local duplicate.
- Unknown formula IDs and incompatible schema versions fail closed.
- Stateless HTTP and stdio transport startup are implemented.
- HTTP rejects oversized and malformed request bodies before handing them to the MCP transport.
- The service includes unit, contract, and transport tests.
- README, API reference, roadmap, architecture, configuration, and source ownership docs are reconciled.
- Full typecheck, Vitest, and build checks are run in a network-enabled Node environment before merge.
