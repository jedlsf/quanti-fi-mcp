# Agent and Developer Instructions

These instructions apply to the entire QuantiFi MCP repository.

## Product purpose

QuantiFi MCP connects the published `@thezelijah/quanti-fi` SDK to MCP clients. It is an integration layer, not a second formula engine. QuantiFi remains the source of truth for formula implementations, metadata, assumptions, validation status, and numerical behavior.

## Read before changing code

Read these files before making architecture or public-contract changes:

1. `README.md`
2. `INSTALLATION_GUIDE.md`
3. `API_REFERENCE.md`
4. `docs/ARCHITECTURE.md`
5. `docs/DEPLOYMENT.md`
6. `SECURITY.md`
7. `CONTRIBUTING.md`

Read the adjacent implementation and tests for every area being changed.

## Engineering rules

- Use TypeScript ESM and the repository's strict compiler options.
- Use Vitest for tests. Do not add Jest or Node's built-in test runner.
- Do not use inferred `any`; use explicit types and `unknown` at untrusted boundaries.
- Preserve `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- Do not change dependency versions, package version, CI, or release workflows unless the task explicitly asks for it.
- Import only documented public QuantiFi and MajikMoney exports.
- Never duplicate or reimplement a QuantiFi formula.
- Never dynamically dispatch from user-controlled method names, member names, import paths, or property paths.
- Never execute catalogue metadata directly. The build-time generator may read the catalogue only to emit compile-time static imports and direct SDK calls; runtime catalogue strings must never drive reflection, property lookup, dynamic imports, or evaluation.
- Expose only formulas marked implemented by the upstream catalogue.
- Keep upstream implementation and validation status separate and unchanged.
- Never convert financial decimal strings to JavaScript `number`.
- Use MajikMoney for currency-bearing values. Only `src/adapters/money` may import or construct MajikMoney.
- Runtime QuantiFi imports must remain inside `src/adapters/quanti-fi`, which owns catalogue adaptation, value hydration, and generated static operation wrappers. The build-time executor generator may import only the documented public SDK catalogue subpath.
- Only `src/adapters/serialization` owns generic JSON-safe result serialization.
- Do not infer exchange rates, tax rules, accounting methods, jurisdictions, day-count conventions, or business assumptions.
- Do not log raw inputs, outputs, credentials, headers, remote addresses, or stack traces.
- Keep the runtime stateless. Do not add calculation history or persistence without a separately reviewed design.
- Bound untrusted request sizes, value depth, collection sizes, decimal/BigInt text, concurrency, execution time, and output sizes.

## Formula execution

The default registry is generated at build time from the installed QuantiFi catalogue. It may include only implemented descriptors with a resolvable formula-to-operation mapping, a public function/static-method binding, and input and return types that have supported lossless MCP wire representations. Generated source must contain direct static imports and direct function/method calls. Runtime execution must resolve the exact formula ID plus operation ID against the live descriptor before calling it.

Pending upstream validation remains visible and unchanged. A generated pending operation must carry a non-empty review rationale and every successful result must disclose that independent validation is pending. Never claim independent validation or upgrade the upstream status. Planned, in-progress, deferred, unresolved, opaque, callback-based, or unsupported operations remain non-executable until a reviewed adapter or public SDK contract makes them safely callable.

## Dependency direction

Transport → MCP tools → application services → application ports/adapters → documented upstream SDK APIs.

Core types and errors remain independent of transport and external SDKs. Do not import SDK values or convert them outside their assigned adapter boundary.

## HTTP and deployment

- Preserve stateless Streamable HTTP. Each request creates a fresh MCP server/transport pair; application services and the process-wide execution gate remain shared for the listener lifetime.
- Keep Host and Origin checks enabled on MCP and application routes.
- Only `/healthz` and `/readyz` may bypass those checks, and only for fixed platform-probe responses.
- Mark readiness false before graceful shutdown.
- Keep stdio as the default local transport. HTTP must be explicitly selected for local/custom endpoints; Docker and Cloud Run deployment manifests must select HTTP explicitly.
- Keep the checked-in staging Cloud Run workflow IAM-authenticated. The separate public deployment must use the external HTTPS load balancer, Cloud Armor, Cloud Run internal-and-cloud-load-balancing ingress, and a load-balancer-overwritten client-IP header. Never expose a public Cloud Run service with unrestricted ingress. Do not parse arbitrary X-Forwarded-For values.
- Keep explicit CPU, memory, concurrency, timeout, scale, and probe limits.
- A worker V8 old-space limit is not a total process-memory limit.
- Do not add request payloads, formula IDs/inputs/results, credentials, remote addresses, or headers to logs.

## Documentation and JSDoc

- Keep the README focused on users and installation.
- Update `API_REFERENCE.md` when tools, schemas, errors, limits, or exported contracts change.
- Update `docs/ARCHITECTURE.md` when boundaries or execution flow change.
- Update `docs/DEPLOYMENT.md` when hosting or operational requirements change.
- Every exported class, type, interface, constant, function, and public method must have meaningful JSDoc.
- Document public interface properties and methods, not only the interface declaration.
- Function JSDoc should describe parameters, return values, and relevant errors or security constraints.
- Keep examples runnable and aligned with the code; do not leave placeholder endpoints presented as live services.

## Verification

Run from the repository root:

~~~powershell
npm run typecheck
npm test
npm run build
npm run check
~~~

For container changes, also build and run the container and execute `node scripts/mcp-smoke-test.mjs`. For hosted changes, record real deployment and authenticated smoke-test evidence before claiming the hosted environment is verified.

Do not claim tests, deployments, scans, or external review passed without fresh evidence.
