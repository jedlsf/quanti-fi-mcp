# AGENTS.md

Repository-level instructions for developers and coding agents.

## Product intent

Build a public MCP integration for the actual `@thezelijah/quanti-fi` SDK. This repository is an adapter and server, not a duplicate calculation engine.

## Required reading

Before architecture or implementation changes, read README.md, MASTERPLAN.md, ROADMAP.md, API_REFERENCE.md, docs/architecture/OVERVIEW.md, docs/architecture/REPOSITORY_STRUCTURE.md, relevant ADRs and adjacent source README files.

## Engineering rules

- Use TypeScript ESM and strict compiler settings.
- Use Vitest for all tests. Do not add Jest or Node's built-in test runner.
- No inferred `any`; prefer explicit types and `unknown` at untrusted boundaries.
- Preserve `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- Do not modify CI, release workflows or deployment configuration outside the approved scope.
- Import QuantiFi documented package exports only. Never import internal `src` or `dist` paths.
- Never reimplement financial or mathematical formulas.
- Never dynamically dispatch from user-controlled method names or property paths.
- Never expose formula descriptors marked planned, in-progress, or deferred through discovery tools.
- An implemented descriptor is metadata, not an MCP executor and not proof of independent validation.
- Never convert financial decimal strings to JavaScript `number`.
- Use MajikMoney for currency-bearing inputs and results. Only src/adapters/money may import or construct MajikMoney.
- Do not infer FX rates, tax rules, accounting methods, jurisdictions, day-count conventions or business assumptions.
- Do not log raw inputs, outputs, credentials, headers or stack traces.
- Keep the initial runtime stateless; no database or calculation history.
- Bound request size, depth, collections, decimal length, BigInt length, concurrency and execution time as calculation support is introduced.
- Every behavior change requires focused Vitest coverage and relevant integration/contract tests.

## Dependency direction

Transport calls MCP tools. Tools call application services. Application services call ports and adapters. Adapters call documented QuantiFi APIs. Core types and errors remain transport- and SDK-independent.

Only `src/adapters/quanti-fi` may import QuantiFi. Only `src/adapters/money` may import or own MajikMoney conversion. Serialization is centralized in `src/adapters/serialization`. No other source layer may convert these SDK values directly.

## Formula catalogue

QuantiFi owns formula IDs and descriptors. MCP consumes the upstream `@thezelijah/quanti-fi/catalog` API and fails closed on an unsupported schema version. Never create a parallel local formula catalogue or scrape Markdown at runtime.

Discovery tools expose only descriptors with `implementationStatus: "implemented"`. They preserve `validationStatus` exactly as upstream; implemented does not imply validated. The discovery server does not execute formulas. Phase 4 provides a bounded static typed executor-registry foundation and tested value-adapter contracts. The registry must remain empty until an operation is explicitly reviewed and registered with formula-specific input parsing and direct-SDK parity tests. Catalogue entries must never populate it automatically.

## CLI boundary

The QuantiFi Commander CLI is a separate developer-facing terminal interface. Do not spawn it from the MCP server, parse its console output, or use process invocation as an SDK adapter. Call documented package APIs in-process.

## Test commands

    npm run typecheck
    npm test
    npm run build
    npm run check

Run focused tests during development, then the full check before marking a milestone complete.

## Documentation and PRs

Update API_REFERENCE.md and relevant architecture docs when public contracts, errors, configuration or security boundaries change. Record long-lived decisions as ADRs. Use .github/PULL_REQUEST_TEMPLATE.md, keep PRs focused, state exclusions, and provide fresh test evidence.
