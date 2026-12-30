# AGENTS.md

Repository-level instructions for developers and coding agents.

## Product intent

Build a public MCP integration for the actual @thezelijah/quanti-fi SDK. This repository is an adapter and server, not a duplicate calculation engine.

## Required reading

Before architecture or implementation changes, read README.md, MASTERPLAN.md, ROADMAP.md, API_REFERENCE.md, docs/architecture/OVERVIEW.md, docs/architecture/REPOSITORY_STRUCTURE.md, relevant ADRs and adjacent source README files.

## Engineering rules

- Use TypeScript ESM and strict compiler settings.
- Use Vitest for all tests. Do not add Jest or Node's built-in test runner.
- No inferred any; prefer explicit types and unknown at untrusted boundaries.
- Preserve exactOptionalPropertyTypes and noUncheckedIndexedAccess.
- Do not modify CI or release workflows unless the task explicitly includes them.
- Import QuantiFi documented package exports only. Never import internal src or dist paths.
- Never reimplement financial or mathematical formulas.
- Never dynamically dispatch from user-controlled method names or property paths.
- Never expose formula descriptors marked planned, in-progress, or deferred through discovery tools.
- An implemented descriptor is metadata, not an MCP executor and not proof of independent validation.
- Never convert financial decimal strings to JavaScript number.
- Use MajikMoney for currency-bearing inputs and results. Only src/adapters/money may import or construct MajikMoney.
- Do not infer FX rates, tax rules, accounting methods, jurisdictions, day-count conventions or business assumptions.
- Do not log raw inputs, outputs, credentials, headers, remote addresses, or stack traces.
- Keep the runtime stateless; no database or calculation history.
- Bound request size, depth, collections, decimal length, BigInt length, concurrency and execution time as calculation support is introduced.

## Dependency direction

Transport calls MCP tools. Tools call application services. Application services call ports and adapters. Adapters call documented QuantiFi APIs. Core types and errors remain transport- and SDK-independent.

Only src/adapters/quanti-fi may import QuantiFi. It owns catalogue adaptation, precision-safe value hydration, and statically selected SDK operation wrappers. Only src/adapters/money may import or own MajikMoney conversion. Serialization is centralized in src/adapters/serialization. No other source layer may import or directly convert these SDK values.

## Formula catalogue and execution

QuantiFi owns formula IDs and descriptors. MCP consumes the upstream @thezelijah/quanti-fi/catalog API and fails closed on an unsupported schema version. Never create a parallel local formula catalogue or scrape Markdown at runtime.

Discovery tools expose only descriptors with implementationStatus implemented. They preserve validationStatus exactly as upstream; implemented does not imply validated.

The calculation registry is separate from the catalogue and contains only manually reviewed typed handlers. Every registration must include an exact formula ID, static public API identity, required parameter order, strict input parser, and handler. The runtime must confirm that the descriptor still matches the registered API, parameter order, exact mapping, and direct wire compatibility before execution. Catalogue entries must never populate the registry automatically.

The default validation policy is validated-only. An individual pending formula may opt in only with allow-pending and a 20–500 character review rationale. The returned result must disclose the pending upstream status. Do not treat this as independent validation. Unregistered formulas remain discovery-only.

Current registrations are limited to four scalar BasicFinance operations: BF.CAGR, BF.PERCENTAGE_CHANGE, BF.RATIO, and BF.DISCOUNT_FACTOR. Add new registrations only with formula-specific tests and direct parity tests against the public SDK method.

## CLI boundary

The QuantiFi Commander CLI is a separate developer-facing terminal interface. Do not spawn it from the MCP server, parse its console output, or use process invocation as an SDK adapter. Call documented package APIs in-process.

## HTTP and hosted deployment

- Preserve stateless Streamable HTTP: a fresh MCP server and transport are created per request while application services remain shared for the listener lifetime.
- Keep Host and Origin validation enabled for all MCP/application routes.
- /healthz and /readyz may bypass Host/Origin validation only because they expose fixed, non-sensitive status data for platform probes.
- Readiness must be withdrawn before graceful shutdown.
- Keep Cloud Run staging IAM-authenticated. Never add public invoker access without an explicit Phase 9 security decision.
- Retain explicit CPU, memory, concurrency, scale, timeout and probe limits.
- The worker V8 old-space setting is not a total process-memory limit; container/OS resource quotas are still mandatory.
- Do not add payload, formula-input, formula-result, credentials, remote-address or header logging.

## Test commands

~~~powershell
npm run typecheck
npm test
npm run build
npm run check
~~~

For a built container, use the commands in docs/verification/PHASE_7_8_VERIFICATION.md. Do not mark the smoke test or staging deployment complete without its real output.

Run focused tests during development, then the full check before marking a milestone complete.

## Documentation and PRs

Update API_REFERENCE.md and relevant architecture docs when public contracts, errors, configuration or security boundaries change. Record long-lived decisions as ADRs. Use .github/PULL_REQUEST_TEMPLATE.md, keep PRs focused, state exclusions, and provide fresh test evidence. Phase 4, Phase 5, Phase 6, and Phase 7–8 verification remain open until command output and, for Phase 8, real staging evidence are recorded in docs/verification/.
