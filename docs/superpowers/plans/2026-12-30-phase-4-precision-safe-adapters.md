# Phase 4 Precision-Safe Adapters Implementation Plan

> **For agentic workers:** Use the implementation plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add bounded, loss-preserving wire adapters and a static executor-registry foundation without enabling calculation execution.

**Architecture:** QuantiFi-specific Decimal/date/unit hydration stays inside the QuantiFi adapter. MajikMoney conversion stays inside the money adapter. A central serializer recursively converts supported runtime values into strict JSON. The registry stores only explicitly created typed wrappers and does not read or generate entries from the catalogue.

**Tech Stack:** TypeScript ESM, QuantiFi 0.2.0 public subpath exports, MajikMoney 2.2.0, Vitest.

**Spec:** docs/superpowers/specs/2026-12-30-phase-4-precision-safe-adapters-design.md

## Global Constraints

- Use only documented QuantiFi package exports.
- Only src/adapters/quanti-fi imports QuantiFi.
- Only src/adapters/money imports MajikMoney.
- Do not convert financial decimal strings through JavaScript number.
- Keep strict, exactOptionalPropertyTypes, noUncheckedIndexedAccess, and no inferred any.
- Do not expose a calculation tool or register real formula executors.
- Reject unknown object instances, unbounded inputs, and invalid wire values.
- Do not modify CI, release workflows, or deployment configuration.

## Review Focus

- Large decimal and money values must never pass through number.
- BigInt must reject non-canonical values and overlong strings.
- Date parsing must reject invalid calendar days, missing timezone offsets, and precision that Date cannot preserve.
- Unit dimensions, scale, offset, and affine status must remain internally consistent.
- Cyclic, deeply nested, sparse, accessor-backed, and non-plain objects must fail safely.

---

### Task 1: Write adapter and registry contract tests

**Files:**
- Create: tests/unit/adapters/money.test.ts
- Create: tests/unit/adapters/quanti-fi-values.test.ts
- Create: tests/unit/adapters/serialization.test.ts
- Create: tests/unit/registry/executor-registry.test.ts

**Interfaces:**
- Expected money API: serializeMajikMoney, deserializeMajikMoney, isMajikMoney.
- Expected QuantiFi API: serializeQuantiFiDecimal, deserializeQuantiFiDecimal, isQuantiFiDecimal, serializeDateOnly, deserializeDateOnly, serializeIsoDateTime, deserializeIsoDateTime, serializeUnitDefinition, deserializeUnitDefinition, serializeQuantity, deserializeQuantity.
- Expected serializer API: serializeBigInt, deserializeBigInt, serializeMcpResult.
- Expected registry API: createRegisteredFormulaExecutor, createFormulaExecutorRegistry.

- [ ] Write unit tests for exact minor-unit strings, decimal round trips, BigInt bounds, dates, quantities, recursive JSON, and static registry lookup.
- [ ] Add negative tests for number-based money/decimal values, unsupported currencies, malformed timestamps, inconsistent units, cycles, unknown classes, and duplicate formula IDs.
- [ ] Confirm tests are written before production adapters are added.

### Task 2: Implement MajikMoney adapter

**Files:**
- Create: src/adapters/money/index.ts
- Modify: package.json
- Modify: package-lock.json

**Interfaces:**
- Wire type: MajikMoneyWireValue = { readonly __type: "MajikMoney"; readonly amount: string; readonly currency: string }.
- Exports: isMajikMoney(value), serializeMajikMoney(value), deserializeMajikMoney(value).
- The amount is a canonical integer minor-unit string. Currency must be an own key of CURRENCIES.

- [ ] Add the direct exact dependency @thezelijah/majik-money 2.2.0.
- [ ] Implement strict shape, currency, amount, and length validation.
- [ ] Rehydrate only through MajikMoney.parseFromJSON and serialize only through the exact minor-unit representation.

### Task 3: Implement QuantiFi value adapters

**Files:**
- Create: src/adapters/quanti-fi/values.ts

**Interfaces:**
- Exports the Decimal, DateOnly, ISO date-time, UnitDefinition, and Quantity serializer/deserializer functions listed in Task 1.
- Unit and quantity wire values carry decimal-string coefficients and explicit dimensions.

- [ ] Import only public QuantiFi subpaths for numeric, dates, and units.
- [ ] Reject number inputs for Decimal wire values and use toDecimal for reconstruction.
- [ ] Validate DateOnly through parseDateOnly; require timezone-qualified ISO date-time values with no precision loss.
- [ ] Reconstruct units and quantities through createUnit/createQuantity and verify derived affine state.

### Task 4: Implement bounded general serialization

**Files:**
- Create: src/adapters/serialization/index.ts

**Interfaces:**
- Export serializeBigInt(value), deserializeBigInt(value), serializeMcpResult(value).
- Fixed defaults: maximum depth 32, nodes 10,000, collection length 1,000, and string length 65,536.

- [ ] Serialize supported JSON primitives, strings, arrays, plain records, MajikMoney, QuantiFi Decimal, BigInt, and Date.
- [ ] Reject non-finite and negative-zero numbers, undefined, symbols, functions, accessors, sparse arrays, cycles, unknown classes, and exceeded bounds.
- [ ] Keep output as JsonValue and prevent object-key prototype mutation.

### Task 5: Implement explicit executor registry foundation

**Files:**
- Create: src/registry/executor-registry.ts
- Modify: src/registry/README.md

**Interfaces:**
- FormulaExecutorDefinition<TInput, TResult> contains formulaId, parseInput(unknown): TInput, and execute(TInput): TResult | Promise<TResult>.
- createRegisteredFormulaExecutor(definition) returns an erased wrapper whose execute accepts unknown and internally parses before calling the typed executor.
- createFormulaExecutorRegistry(entries) returns exact get/has/listFormulaIds lookup over a private Map.

- [ ] Validate non-empty, bounded, trimmed formula IDs.
- [ ] Reject duplicate IDs.
- [ ] Ensure the registry never derives entries from formula catalogue metadata and starts empty unless explicit wrappers are supplied.
- [ ] Keep it disconnected from MCP tools until Phase 5.

### Task 6: Integrate exports and documentation

**Files:**
- Modify: src/index.ts
- Modify: README.md
- Modify: API_REFERENCE.md
- Modify: AGENTS.md
- Modify: MASTERPLAN.md
- Modify: ROADMAP.md
- Modify: docs/README.md
- Modify: docs/architecture/OVERVIEW.md
- Modify: docs/architecture/REPOSITORY_STRUCTURE.md
- Modify: docs/architecture/TESTING_STRATEGY.md
- Modify: tests/README.md
- Modify: src/adapters/money/README.md
- Modify: src/adapters/serialization/README.md
- Modify: docs/adr/0005-precision-safe-wire-adapters.md

- [ ] Export the adapters and registry from the package entrypoint.
- [ ] Document wire formats, bounds, failure behavior, and what remains unavailable.
- [ ] Update the roadmap status only for work actually implemented; calculation execution remains unavailable.

### Task 7: Verification

- [ ] Run npm run typecheck.
- [ ] Run npm test.
- [ ] Run npm run build.
- [ ] Run npm run check.
- [ ] Review the entire branch diff and keep any verification claims tied to actual command output.
