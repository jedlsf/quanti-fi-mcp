# AGENTS.md

Repository-level instructions for developers and coding agents.

## Product intent

Build a public MCP integration for the actual @thezelijah/quanti-fi SDK. This repository is an adapter and server, not a duplicate calculation engine.

## Required reading

Before architecture or implementation changes, read README.md, MASTERPLAN.md, ROADMAP.md, API_REFERENCE.md, docs/architecture/OVERVIEW.md, docs/architecture/REPOSITORY_STRUCTURE.md, relevant ADRs and adjacent source README files.

## Engineering rules

- Use TypeScript ESM and strict compiler settings.
- Use Vitest for all unit tests. Do not add Jest or Node's built-in test runner.
- No inferred any; prefer explicit types and unknown at untrusted boundaries.
- Preserve exactOptionalPropertyTypes and noUncheckedIndexedAccess.
- Do not modify CI, release workflows or deployment configuration outside the approved scope.
- Import QuantiFi documented package exports only. Never import internal src or dist paths.
- Never reimplement financial or mathematical formulas.
- Never dynamically dispatch from user-controlled method names or property paths.
- Never expose formulas marked planned, in-progress or deferred.
- Never convert financial decimal strings to JavaScript number.
- Use MajikMoney for currency-bearing inputs and results.
- Do not infer FX rates, tax rules, accounting methods, jurisdictions, day-count conventions or business assumptions.
- Do not log raw inputs, outputs, credentials, headers or stack traces.
- Keep initial runtime stateless; no database for calculation-only behavior.
- Bound request size, depth, collections, decimal length, BigInt length, concurrency and execution time.
- Every behavior change requires focused Vitest coverage and relevant integration/contract tests.

## Dependency direction

Transport calls MCP tools. Tools call application services. Application services call the registry and adapters. Adapters call documented QuantiFi APIs. Core types and errors remain transport- and SDK-independent.

Only src/adapters/quanti-fi may import QuantiFi. Only src/adapters/money may own MajikMoney conversion. Serialization is centralized in src/adapters/serialization.

## Formula catalogue

QuantiFi owns formula IDs and descriptors. MCP consumes upstream metadata and keeps only explicit typed executors. Never create a parallel local formula catalogue. If the upstream catalogue is missing or incompatible, fail closed.

## Test commands

    npm run typecheck
    npm test
    npm run build
    npm run check

Run focused tests during development, then the full check before marking a milestone complete.

## Documentation and PRs

Update API_REFERENCE.md and relevant architecture docs when public contracts, errors, configuration or security boundaries change. Record long-lived decisions as ADRs. Use .github/PULL_REQUEST_TEMPLATE.md, keep PRs focused, state exclusions, and provide fresh test evidence.
