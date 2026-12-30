# QuantiFi MCP SDK and Catalogue Discovery Implementation Plan

> **For agentic workers:** Execute this plan inline with test-driven development. Steps use checkbox syntax.

**Goal:** Deliver a stateless QuantiFi MCP discovery service backed by the published QuantiFi 0.2.0 formula catalogue.

**Architecture:** An SDK adapter implements an application-owned catalogue port; the application service owns compatibility and discovery use cases; MCP tools are thin handlers; transport modules own HTTP/stdio lifecycle. HTTP uses one sessionless transport per request and validates request budgets before protocol parsing.

**Tech Stack:** TypeScript ESM, Node.js, official MCP TypeScript SDK v2, Zod 4, QuantiFi 0.2.0, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-mcp-sdk-catalogue-discovery-design.md`

## Global Constraints

- QuantiFi dependency is exactly `0.2.0`.
- Supported formula catalogue schema is exactly `1.0.0`.
- Only `src/adapters/quanti-fi` imports QuantiFi.
- Only documented package exports may be imported.
- Discovery tools are read-only; no calculation execution is included.
- No formula implementation or catalogue is duplicated locally.
- Preserve strict TypeScript, `exactOptionalPropertyTypes`, and `noUncheckedIndexedAccess`.
- No inferred `any`; use `unknown` at untrusted boundaries.
- HTTP body limit defaults to 64 KiB; rate limit defaults to 120 requests per 60 seconds per socket peer.
- Do not trust `X-Forwarded-For` without a future proxy-trust design.
- Do not log raw payloads, financial data, credentials, headers, or stack traces.

## Review Focus

- Incompatible catalogue schema must stop service startup rather than silently degrade.
- Formula descriptors with unsupported wire types remain discoverable metadata and are not advertised as MCP-callable.
- Missing Host headers, disallowed Host/Origin values, and malformed URLs must be rejected safely.
- Chunked request bodies must not bypass the request-size ceiling.
- A full rate-limit key table must fail closed for new identities instead of growing without bound.

---

### Task 1: SDK adapter and catalogue application service

**Files:**
- Create: `src/adapters/quanti-fi/catalog.ts`
- Create: `src/application/catalog/catalog-port.ts`
- Create: `src/application/catalog/catalog-service.ts`
- Test: `tests/unit/application/catalog/catalog-service.test.ts`
- Test: `tests/contract/quanti-fi-catalog.test.ts`

- [ ] Define transport-neutral catalogue port types matching the public descriptor structure.
- [ ] Write service tests for version compatibility, domain filtering, implemented-only search, exact lookup, and invalid inputs.
- [ ] Verify tests fail before implementation.
- [ ] Implement the public SDK adapter and application service.
- [ ] Run the focused tests and full test suite.

### Task 2: MCP tool registration and server factory

**Files:**
- Create: `src/config/version.ts`
- Create: `src/server/tools/catalog-tools.ts`
- Create: `src/server/create-server.ts`
- Modify: `src/index.ts`
- Test: `tests/unit/server/catalog-tools.test.ts`

- [ ] Register the four read-only discovery tools with strict Zod input schemas.
- [ ] Return structured JSON and concise human-readable text.
- [ ] Map known integration errors to safe tool errors; hide unexpected details.
- [ ] Test exact tool names and verify no calculation tool is registered.

### Task 3: Configuration, HTTP/stdio transports, and request controls

**Files:**
- Modify: `src/config/env.ts`
- Create: `src/security/request-body.ts`
- Create: `src/security/rate-limiter.ts`
- Create: `src/server/transport/http.ts`
- Create: `src/server/transport/stdio.ts`
- Create: `src/main.ts`
- Modify: `.env.example`
- Modify: `package.json`
- Test: `tests/unit/config/env.test.ts`
- Test: `tests/unit/security/request-body.test.ts`
- Test: `tests/unit/security/rate-limiter.test.ts`
- Test: `tests/integration/http-transport.test.ts`

- [ ] Add validated allowed-host/origin and request-timeout configuration.
- [ ] Test JSON body parsing, content-length rejection, chunked overflow, malformed JSON, and empty requests.
- [ ] Test fixed-window limits, expiry, and maximum tracked identities.
- [ ] Implement health route, MCP route, host/origin checks, body limits, and per-peer rate limiting.
- [ ] Implement per-request stateless Streamable HTTP and long-lived stdio startup.
- [ ] Run focused and full checks.

### Task 4: Public documentation and release readiness

**Files:**
- Modify: `README.md`
- Modify: `API_REFERENCE.md`
- Modify: `MASTERPLAN.md`
- Modify: `ROADMAP.md`
- Modify: `AGENTS.md`
- Modify: `docs/architecture/OVERVIEW.md`
- Modify: `docs/architecture/FORMULA_CATALOG_INTEGRATION.md`
- Modify: `docs/architecture/MCP_TOOL_CONTRACTS.md`
- Modify: `docs/architecture/REPOSITORY_STRUCTURE.md`
- Modify: `docs/architecture/SECURITY_MODEL.md`
- Modify: `docs/architecture/TESTING_STRATEGY.md`
- Modify: `src/server/README.md`
- Modify: `src/application/README.md`
- Modify: `src/adapters/quanti-fi/README.md`
- Modify: `src/security/README.md`
- Modify: `tests/README.md`
- Modify: `docs/README.md`

- [ ] Remove stale references to the upstream catalogue being unavailable.
- [ ] Document tool schemas, transports, configuration, and explicit calculation-execution exclusion.
- [ ] Update phase statuses and source ownership.
- [ ] Run typecheck, all tests, build, and documentation-link/path checks.

## Final verification

- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run check`

No completion claim may be made without fresh output from the relevant command.
