# Phase 5 Typed Calculation Execution Implementation Plan

> For agentic workers: use the implementation plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add one MCP calculation tool backed by a static, formula-specific QuantiFi executor registry and keep the remaining Phase 4 verification gate visible.

**Architecture:** The QuantiFi adapter owns static SDK imports. The application layer owns strict input parsing, descriptor-to-registration checks, validation policy, resource budgets, and normalized results. MCP exposes one thin tool and never selects SDK members from caller-supplied strings.

**Tech Stack:** TypeScript ESM, QuantiFi 0.2.0 public subpaths, Zod 4, MCP SDK v2, Vitest.

**Spec:** docs/superpowers/specs/2026-12-30-phase-5-typed-calculation-execution-design.md

## Global Constraints

- Only src/adapters/quanti-fi may import QuantiFi.
- Never convert decimal strings through JavaScript number.
- Never dispatch from catalogue metadata, caller-supplied names, reflection, or dynamic imports.
- Default validation policy is validated-only; pending opt-in must be per formula and carry a rationale.
- Preserve strict TypeScript, exactOptionalPropertyTypes, noUncheckedIndexedAccess, and no inferred any.
- Do not modify CI, release workflows, deployment configuration, or package versions.
- Do not log or echo raw financial inputs, results, or dependency exceptions.

## Review Focus

- A catalogue descriptor changes API member, parameter order, compatibility, or return wire shape: reject before execution.
- A pending formula lacks explicit per-registration opt-in or rationale: reject before execution.
- Caller supplies accessors, unknown fields, sparse structures, numbers instead of decimal strings, or oversized JSON: reject without invoking the SDK.
- An unregistered but implemented formula: return discovery-only, not-executable behavior.
- A synchronous SDK operation exceeds its elapsed budget: return a resource error; note that this is post-completion detection, not preemption.

---

### Task 1: Extend the registry contract

**Files:** Modify src/registry/executor-registry.ts; modify tests/unit/registry/executor-registry.test.ts.

- [x] Store exact public API identity and ordered required parameter names.
- [x] Add validated-only and explicit allow-pending policies.
- [x] Require review rationale for pending opt-in.
- [x] Preserve exact lookup and duplicate rejection.

### Task 2: Add the QuantiFi static adapter calls

**Files:** Create src/adapters/quanti-fi/executors.ts.

- [x] Add static BasicFinance calls for CAGR, percentage change, ratio, and discount factor.
- [x] Keep QuantiFi imports inside the existing adapter boundary.

### Task 3: Add curated registrations and input contracts

**Files:** Create src/application/execution/default-executors.ts.

- [x] Add strict Zod schemas for each registered formula.
- [x] Accept bounded Decimal strings only.
- [x] Register exact formula IDs, API identities, and parameter order.
- [x] Opt the initial pending formulas in individually with documented rationale.

### Task 4: Add the execution application service

**Files:** Create src/application/execution/calculation-service.ts.

- [x] Check upstream implementation and exact operation metadata before execution.
- [x] Enforce validation policy and disclose pending validation in results.
- [x] Normalize input/output through the Phase 4 serializer.
- [x] Bound input bytes, concurrency, and elapsed time.
- [x] Map failures to stable errors without leaking raw values.

### Task 5: Register the MCP tool and compose the server

**Files:** Create src/server/tools/calculation-tools.ts; modify src/server/create-server.ts; modify catalog capability reporting.

- [x] Add one quanti_fi_calculate tool with strict top-level input shape.
- [x] Compose the explicit default registry and execution service.
- [x] Advertise calculation capability only when the registry is non-empty.

### Task 6: Add direct SDK parity and contract tests

**Files:** Create calculation-service and tool tests; update registry and catalog service tests.

- [x] Cover direct parity for every registered operation.
- [x] Cover unregistered formula rejection, extra fields, numeric-input rejection, and pending-policy behavior.
- [ ] Run focused Phase 5 tests and inspect results.
- [ ] Run the full npm run check.

### Task 7: Reconcile the Phase 4 verification gate

**Files:** Update ROADMAP, MASTERPLAN, API_REFERENCE, AGENTS, architecture docs, the Phase 4 plan, and the Phase 4 verification checklist.

- [x] Record Phase 4 implementation as merged without claiming checks passed.
- [x] Add a separate checklist for Phase 4 command evidence.
- [ ] Obtain fresh local Phase 4 typecheck, test, build, and full-check output.

### Task 8: Final review

- [ ] Review full branch diff and all security/metadata boundaries.
- [ ] Run npm run check.
- [ ] Record any remaining limitations and update this plan.
