# Security Model

## Threats

Every HTTP request and calculation input is untrusted. Threats include oversized or chunked payloads, malformed JSON, Host/Origin spoofing, excessive request rates, bounded-map exhaustion, protocol misuse, dependency compromise, internal error leakage, hostile structured values, descriptor drift, accidental dynamic dispatch, formula-level input abuse, and expensive synchronous computation.

## Invariants

1. No arbitrary code execution or dynamic method dispatch.
2. Catalogue metadata never authorizes or creates an executor.
3. QuantiFi remains the source of truth for formula metadata and numerical behavior.
4. HTTP request limits apply before MCP JSON parsing.
5. Unsupported catalogue schema versions fail closed.
6. No calculation input/result persistence.
7. Logs exclude payloads, financial values, secrets, headers, cookies, and stack traces.
8. Public errors never expose raw internal exception details.
9. Runtime dependencies are deliberately pinned and reviewed.
10. Only explicitly registered direct public SDK operations can execute.

## Transport controls

- HTTPS is expected in production; TLS may terminate at the hosting platform.
- The Node middleware guards validate Host and Origin hostnames without considering ports.
- The Streamable HTTP transport applies a second, exact check on the MCP endpoint: Host values include the port when present, and Origin values include scheme, hostname and port.
- Configure allowed Host and Origin values explicitly for a public deployment.
- Requests without Origin are allowed for non-browser MCP clients.
- Stateless Streamable HTTP uses a fresh MCP server/transport pair per request.
- Request body size is capped before JSON parsing, including chunked bodies.
- Node HTTP request/header timeouts and conservative header limits are configured.
- Rate limiting is keyed by direct socket peer address; forwarded IP headers are not trusted.
- The in-memory rate limiter has a hard cap on tracked peer identities and fails closed when full.

## Application controls

- Strict Zod schemas reject unknown tool input keys.
- Query and formula IDs have explicit length limits.
- Only supported catalogue schema 1.0.0 is accepted.
- Discovery tools expose implemented formula descriptors only and preserve validation status.
- Calculation dispatch uses a private static registry and exact formula ID lookup.
- The descriptor must match the registered API identity and ordered input parameters.
- Non-direct compatibility, family/unresolved operation mapping, unknown IDs, and metadata drift fail closed.
- No reflection, dynamic imports, expression evaluation, caller-selected member names, or CLI process spawning.

## Precision-safe adapters

- Decimal is accepted and emitted as a bounded string through QuantiFi's isolated Decimal context; JavaScript number is not used for financial values.
- MajikMoney uses an explicit currency code and integer minor-unit string, with currency validation through its public currency table.
- BigInt is a canonical bounded base-10 string.
- DateOnly is validated as a real calendar day; date-times require an explicit timezone and at most millisecond precision.
- Unit and quantity wire values preserve their dimension, scale, offset, affine status and Decimal coefficients.
- General result serialization is bounded by depth, node, collection and string limits. Accessors, hidden properties, cycles, sparse arrays, unsupported instances and implicit coercion are rejected.

## Calculation controls

- The initial registry exposes only four scalar BasicFinance operations.
- All scalar inputs are decimal strings and each formula has a strict schema.
- Normalized input size is limited to 16 KiB.
- Concurrent calculations are limited to four.
- The elapsed budget is 2,500 ms and is checked after synchronous SDK execution. It does not interrupt CPU-bound synchronous work.
- The output passes through the Phase 4 bounded serializer.
- Pending validation is denied by default; per-formula opt-in requires an explicit rationale and the response discloses the pending status.
- Expensive iterative, stochastic, optimization, market-data, and stateful operations are not registered.

Before registering computationally intensive operations, add worker/process isolation with hard timeouts, bounded memory, and termination behavior. Do not interpret the current elapsed check as hard CPU preemption.

## Operations

Structured operational logs may contain request IDs, tool names, duration, outcome, and stable error code only. Do not log request bodies, formula input values, calculation outputs, authorization headers, cookies, secrets, or exception stack traces.

## Privacy

The service is stateless and does not require account identity. It does not retain formula search queries, calculation inputs, outputs, or history. Future persistence or analytics requires a separate ADR, retention statement, and privacy review.

## Public release gates

Host/Origin behavior, body limits, rate controls, error redaction, schema compatibility tests, calculation parity tests, input/output budgets, and adversarial checks must pass. Hosted release additionally requires worker/process isolation for any expensive operation and verified deployment configuration.
