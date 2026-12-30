# Phase 5: Typed Calculation Execution — Design

## Intent

Expose a safe calculation capability through one stable MCP tool, backed by explicit static registrations of public QuantiFi operations. The objective is to let clients execute a curated subset of formulas while keeping QuantiFi as the sole formula implementation owner and preventing catalogue metadata from becoming executable code.

## Goals

- Add one quanti_fi_calculate tool with exact formula-ID routing.
- Add strict formula-specific input schemas and decimal-string validation.
- Extend the static registry with public API identity, ordered parameter names, validation policy, and a required rationale for pending-validation opt-in.
- Compare every registered operation against the current upstream formula descriptor before calling it.
- Register a small, explicit set of low-cost BasicFinance scalar operations.
- Match direct QuantiFi SDK results in parity tests.
- Normalize all outputs through the Phase 4 bounded serializer.
- Apply input byte, concurrency, elapsed-time, collection, and output limits.
- Advertise calculation capability only when a non-empty registry is composed into the MCP server.
- Update API, architecture, security, tests, roadmap, and checklist documentation.
- Preserve an explicit Phase 4 verification checklist until local command output is supplied.

## Non-goals

- No registry generation from the formula catalogue.
- No dynamic method/property dispatch, reflection, arbitrary imports, expression evaluation, CLI subprocesses, or user code.
- No all-formula executor population. Unregistered formulas remain discovery-only.
- No iterative solvers, Monte Carlo, optimization, market data, account state, trading, ledgers, persistence, FX, statutory tax selection, or professional-advice behavior.
- No CI, release workflow, deployment, or package version changes.
- No hard CPU preemption for synchronous SDK methods; operations requiring preemption remain excluded pending worker/process isolation.

## Approaches considered

1. One MCP tool per formula. Rejected because tool count and protocol schemas would scale with the catalogue and drift independently.
2. Generic catalogue-driven dispatcher. Rejected because API references are metadata and runtime member lookup would turn untrusted data into code selection.
3. One calculate tool over a statically curated typed registry. Selected. Each entry contains a parser, exact public API identity, parameter contract, and statically imported handler. Runtime descriptor matching detects upstream drift and fails closed.

## Validation policy

Validated formulas are accepted with the default validated-only policy. Pending formulas are rejected unless the individual static registration opts in with allow-pending and a 20–500 character review rationale. Successful pending results include both the upstream status and a notice that independent validation remains pending. This policy is per formula, never inferred from an aggregate domain status.

## Initial formula set

- BF.CAGR — BasicFinance.cagr
- BF.PERCENTAGE_CHANGE — BasicFinance.percentageChange
- BF.RATIO — BasicFinance.ratio
- BF.DISCOUNT_FACTOR — BasicFinance.discountFactor

All inputs are finite bounded Decimal strings. No JSON number is accepted for these formula parameters.

## Resource and error boundaries

- Input must normalize to a plain JSON object.
- Normalized input is limited to 16 KiB.
- Maximum concurrent calculations: 4.
- Maximum elapsed budget: 2,500 ms; this is measured after synchronous SDK work returns and is not an interrupt mechanism.
- Outputs use the Phase 4 serializer's depth, node, collection, and string limits.
- Unknown, unregistered, mismatched descriptors, unsupported shapes, and pending-without-opt-in formulas fail closed with stable error codes.
- Raw financial inputs, outputs, stack traces, and dependency exception details are never logged or returned.

## Acceptance

- Five MCP tools are registered: four discovery tools and one calculate tool.
- Each static executor has a direct parity test against its public QuantiFi method.
- Invalid decimal strings, numeric JSON numbers, missing fields, extra fields, and denominator/domain errors are handled deterministically.
- Unregistered, non-implemented, metadata-drifted, unsupported, and pending-without-opt-in formulas are rejected.
- Pending-but-opted-in formulas carry an explicit validation disclosure.
- API and security documentation state the current narrow scope and all unavailable capabilities.
- npm run check is run locally before merge and its actual output is recorded.
