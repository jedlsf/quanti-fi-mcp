# Security Model

## Threats

Every HTTP request is untrusted. Threats include oversized or chunked payloads, malformed JSON, Host/Origin spoofing, excessive request rates, bounded-map exhaustion, protocol misuse, dependency compromise, and internal error leakage. Future calculation execution adds numerical resource exhaustion, huge Decimal/BigInt inputs, arbitrary method selection, and malformed nested structures.

## Invariants

1. No arbitrary code execution or dynamic method dispatch.
2. Discovery exposes implemented descriptors only; catalogue metadata does not authorize calculation execution.
3. QuantiFi remains the source of truth for formula metadata and numerical behavior.
4. HTTP request limits apply before MCP JSON parsing.
5. Unsupported catalogue schema versions fail closed.
6. No calculation input/result persistence.
7. Logs exclude payloads, financial values, secrets, headers, cookies, and stack traces.
8. Public errors never expose raw internal exception details.
9. Runtime dependencies are deliberately pinned and reviewed.
10. Current tools are read-only metadata discovery tools.

## Controls

### Transport

- HTTPS is expected in production; TLS may terminate at the hosting platform.
- The Node middleware guards validate Host and Origin hostnames without considering ports.
- The Streamable HTTP transport applies a second, exact check on the MCP endpoint: Host values include the port when present, and Origin values include scheme, hostname and port.
- Configure `MCP_ALLOWED_HOSTS` with the exact Host header values and `MCP_ALLOWED_ORIGINS` with exact Origin URLs. The server derives hostname-only lists for the outer Node middleware guards.
- Requests without an Origin header are allowed for non-browser MCP clients.
- Stateless Streamable HTTP uses a fresh MCP server/transport pair per request.
- Request body size is capped before JSON parsing, including chunked bodies.
- Node HTTP request/header timeouts and conservative header limits are configured.
- Rate limiting is keyed by direct socket peer address; forwarded IP headers are not trusted.
- The in-memory rate limiter has a hard cap on tracked peer identities and fails closed when full.

### Application

- Strict Zod schemas reject unknown input keys.
- Query/formula IDs have explicit length limits.
- Only supported catalogue schema `1.0.0` is accepted.
- Only implemented formula descriptors are exposed; validation status is returned unchanged.
- Formula execution, arbitrary imports, expression evaluation, and CLI process spawning are absent.

### Future numeric adapters

Decimal strings remain exact, BigInt length is checked before parsing, dates and unit IDs are explicit, MajikMoney enforces currency semantics, and no implicit FX or policy selection occurs. These controls must be implemented and tested before calculation execution is enabled.

### Operations

Structured operational logs may contain request IDs, tool names, duration, outcome, and stable error code only. Do not log request bodies, formula input values, calculation outputs, authorization headers, cookies, secrets, or exception stack traces.

## Error disclosure

INVALID_ARGUMENT identifies the expected shape without echoing hostile values. CATALOG_SCHEMA_INCOMPATIBLE reports expected/actual schema identifiers. FORMULA_NOT_FOUND identifies the supplied stable formula identifier. Internal and dependency errors return generic messages without stack traces.

## Privacy

The service is stateless and does not require account identity. It does not retain formula search queries, calculation inputs, outputs, or history. Future persistence or analytics requires a separate ADR, retention statement, and privacy review.

## Public release gates

Host/Origin behavior, body limits, rate controls, error redaction, and schema compatibility tests must pass. Future calculation release additionally requires numeric limits, direct-SDK parity, and adversarial testing of formula-specific inputs.
