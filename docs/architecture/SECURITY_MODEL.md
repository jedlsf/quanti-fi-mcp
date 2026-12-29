# Security Model

## Threats

The public endpoint treats every request as hostile. Threats include oversized/deep payloads, numerical resource exhaustion, malformed nested objects, huge decimals/BigInts, formula ID spoofing, arbitrary method selection, dependency compromise, information leakage, session exhaustion, host-header attacks and excessive concurrency.

## Invariants

1. No arbitrary code execution.
2. Only static registered formula IDs execute.
3. QuantiFi remains responsible for formula-specific validation and resource limits.
4. MCP adds transport and request budgets before SDK invocation.
5. Unsupported fields and semantic types are rejected.
6. No calculation input/result persistence by default.
7. Logs exclude raw financial values, payloads, secrets, headers and cookies.
8. Stack traces and internal exceptions are not returned.
9. Dependencies are deliberately pinned and reviewed.
10. Tools perform read-only computation with no external side effects.

## Controls

### Transport
HTTPS in production, host/origin validation according to MCP guidance, request body ceiling before JSON parsing, explicit path handling, conservative session and concurrency budgets.

### Application
Zod schemas, strict unknown-key handling, query/depth/field/array limits, exact formula ID lookup before conversion, execution budgets and deadlines, stable error mapping.

### Numeric adapters
Decimal strings remain exact, BigInt length is checked before parsing, dates and unit IDs are explicit, MajikMoney enforces currency semantics, and no implicit FX or policy selection occurs.

### Operations
Rate limiting, global quotas where required, bounded concurrency, structured logs containing request ID/tool/duration/outcome/error code only, aggregate metrics, health checks, and dependency/container scanning.

## Error disclosure

INVALID_ARGUMENT identifies the expected field/type without echoing hostile values. FORMULA_NOT_FOUND identifies an unknown stable ID. RESOURCE_LIMIT_EXCEEDED identifies the limit class. DEPENDENCY_ERROR and INTERNAL_ERROR return generic messages and correlation IDs, never stack traces.

## Privacy

The initial service is stateless and does not require account identity. Do not retain inputs or outputs. Future persistence or analytics requires a separate ADR, retention statement and privacy review.

## Public release gates

Adversarial suites pass, resource limits are load-tested, logs are checked for financial data leakage, host validation and error redaction are tested, no unsupported formula can execute, and dependency findings are reviewed.
