# QuantiFi MCP Architecture and Scaffold Implementation Plan

> For agentic workers: use the Superpowers execution workflow to implement each task. Steps use checkbox syntax for tracking.

**Goal:** Establish the documented architecture and TypeScript/Vitest scaffold for the public QuantiFi MCP integration.

**Architecture:** The service is a thin MCP layer over the published QuantiFi SDK. QuantiFi owns formula metadata and implementations; this repository owns wire contracts, typed adapters, explicit executor registration and transport. The initial PR includes only the configuration/error foundation and documentation.

**Tech Stack:** Node.js versions supported by QuantiFi, TypeScript ESM, official MCP SDK v2, Zod 4, Vitest, QuantiFi and MajikMoney.

**Spec:** docs/superpowers/specs/2026-12-30-quanti-fi-mcp-design.md

## Global constraints

- Use TypeScript ESM and strict compiler settings.
- Preserve exactOptionalPropertyTypes and noUncheckedIndexedAccess.
- Use Vitest for all test suites.
- Import QuantiFi public exports only.
- Do not duplicate formula methods or metadata.
- Preserve decimal strings and MajikMoney semantics.
- Do not implement arbitrary method dispatch or code execution.
- Do not log or persist raw calculation inputs by default.
- Expose only upstream formulas approved by execution policy.
- Keep this PR limited to docs, scaffold and tested foundation modules.

## Review focus

- Invalid environment values fail fast with predictable validation errors.
- Endpoint path validation rejects query strings and malformed paths.
- Request-size and rate-limit settings remain within hard bounds.
- Service error causes do not leak through public messages.
- Scaffold documentation does not describe planned tools as available.

## Task 1: Project package and TypeScript test baseline

Files: package.json, tsconfig.json, vitest.config.ts, .gitignore, .env.example.

- [ ] Configure npm scripts for typecheck, test, build and check.
- [ ] Configure strict NodeNext TypeScript with exact optional and unchecked-index protection.
- [ ] Configure Vitest Node environment and unit-test discovery.
- [ ] Document local environment defaults without secrets.
- [ ] Verify clean install, typecheck, tests and build.

## Task 2: Validated runtime configuration

Files: src/config/env.ts, tests/unit/config/env.test.ts, src/index.ts.

Interface: parseConfig(environment?: NodeJS.ProcessEnv): AppConfig.

Tests: defaults, normalized valid values, invalid TCP port, malformed endpoint path, request/rate bounds, frozen result.

- [ ] Write focused Vitest cases.
- [ ] Run them and verify failure before implementation.
- [ ] Implement Zod schema and immutable config mapping.
- [ ] Verify focused tests pass.
- [ ] Run typecheck.

## Task 3: Stable errors and JSON wire types

Files: src/core/errors/*, src/core/types/*, tests/unit/core/errors/quanti-fi-mcp-error.test.ts, src/index.ts.

Interfaces: QuantiFiMcpErrorCode literal union; QuantiFiMcpError Error subclass with stable code, scalar-only details and optional cause; recursive JSON-safe JsonValue type.

Tests: preserve code/details, preserve cause without including it in public message, support omitted details.

- [ ] Write focused Vitest tests.
- [ ] Verify failure before implementation.
- [ ] Implement error types and shared JSON types.
- [ ] Verify focused tests pass.
- [ ] Run typecheck.

## Task 4: Architecture and repository docs

Files: README.md, API_REFERENCE.md, AGENTS.md, MASTERPLAN.md, ROADMAP.md, CONTRIBUTING.md, SECURITY.md, docs/README.md, docs/architecture/*, docs/adr/*, docs/superpowers/specs/*, docs/superpowers/plans/*, skills/*, .github/PULL_REQUEST_TEMPLATE.md.

- [ ] Document product scope, non-goals and current implementation status.
- [ ] Document tool contracts as planned, not implemented.
- [ ] Document upstream catalogue dependency and fail-closed execution.
- [ ] Document exact folder structure and ownership boundaries.
- [ ] Document security, testing and deployment architecture.
- [ ] Add contributor, agent and PR guidance.
- [ ] Cross-check links and status wording against the actual tree.

## Task 5: Verify and open the scaffold PR

- [ ] Inspect the complete diff and exact repository tree.
- [ ] Run npm run typecheck.
- [ ] Run npm test.
- [ ] Run npm run build.
- [ ] Run npm run check.
- [ ] Verify docs do not claim a live endpoint or live calculation tools.
- [ ] Verify the upstream catalogue dependency is explicit.
- [ ] Open a draft PR with scope, exclusions and test evidence.

## Later implementation tasks

1. Add the machine-readable catalogue in QuantiFi.
2. Implement MCP server factory and transports.
3. Implement catalogue adapter and discovery services.
4. Implement precision-safe adapters and explicit executors.
5. Register tools and add formula parity tests.
6. Add security/adversarial suites and resource limits.
7. Deploy to Cloud Run and verify the remote MCP endpoint.
8. Prepare the public ChatGPT plugin.
