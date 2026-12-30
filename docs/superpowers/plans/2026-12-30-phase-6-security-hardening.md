# Phase 6 Security Hardening Implementation Plan

> For agentic workers: use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Execute every registered calculation in a terminable child process while keeping resource limits effective across the entire Node server process.

**Architecture:** The parent calculation service validates catalogue metadata and normalizes inputs, then delegates to a fresh Node child process over JSON IPC. A static worker registry executes the formula and serializes its result; the parent enforces process termination, output bounds, safe error mapping, and a shared admission gate.

**Tech Stack:** TypeScript ESM, Node child_process.fork, Node IPC JSON serialization, QuantiFi SDK, Zod, Vitest.

**Spec:** docs/superpowers/specs/2026-12-30-phase-6-security-hardening-design.md

## Global Constraints

- Keep the Node engine floor at ^22.12.0.
- Keep the QuantiFi formula registry static and exact-ID based.
- Do not add dynamic imports, reflection, arbitrary code execution, or CLI subprocesses.
- Preserve the four Phase 5 formula registrations and their pending-validation disclosures.
- Keep input at 16,384 bytes, concurrency at 4, deadline at 2,500 ms, aggregate output at 131,072 bytes, and worker old-space at 64 MiB.
- Do not claim that the V8 old-space cap is a total process memory cap.
- Do not change package versions, dependencies, lockfiles, CI, or release workflows.

## Review Focus

- Child startup consumes the same 2,500 ms deadline as formula execution.
- Synchronous runaway work is terminated by the parent, not by an event-loop timer inside the child.
- Malformed, duplicate, extra-field, and missing IPC responses fail closed.
- Error messages, stack traces, and arbitrary environment values never cross the worker boundary.
- Independent service instances share the same process-wide concurrency limit.

---

### Task 1: Process limits and execution admission

**Files:**
- Create: src/application/execution/execution-limits.ts
- Create: src/application/execution/execution-gate.ts
- Test: tests/unit/application/execution/calculation-service.test.ts

**Interfaces:**
- Produces CALCULATION_LIMITS and createCalculationExecutionGate(maximumConcurrentExecutions).
- Produces CalculationExecutionGate.tryAcquire() and release().
- Default sharedCalculationExecutionGate is used by calculation services.

- [x] Define immutable limits and a process-wide gate.
- [x] Add a cross-service concurrency test that occupies four slots and rejects a fifth.
- [ ] Run the focused test and record RED/GREEN output locally.

### Task 2: Child-process runner and worker protocol

**Files:**
- Create: src/application/execution/calculation-runner.ts
- Create: src/application/execution/calculation-worker.ts
- Create: tests/fixtures/execution-worker.mjs
- Create: tests/adversarial/calculation-process.test.ts

**Interfaces:**
- CalculationRunner.execute(formulaId, inputs) returns bounded JsonValue.
- createCalculationProcessRunner(options) is the production runner.
- The worker accepts one { formulaId, inputs } message and responds with either { ok, result } or { ok, code }.

- [x] Add process-runner tests for success, safe errors, malformed IPC, hard termination, and output limits.
- [x] Implement a fresh child process with JSON serialization, allowlisted environment, suppressed stdio, and bounded V8 old-space.
- [x] Enforce a 2,500 ms parent deadline and terminate malformed or failed workers.
- [ ] Run the adversarial process suite and record RED/GREEN output locally.

### Task 3: Calculation service and HTTP composition

**Files:**
- Modify: src/application/execution/calculation-service.ts
- Modify: src/server/transport/http.ts
- Test: tests/unit/application/execution/calculation-service.test.ts

**Interfaces:**
- CalculationService uses an injected CalculationRunner and CalculationExecutionGate.
- The default runner is the isolated child-process runner.
- HTTP creates the application calculation service once and injects the same service into each stateless per-request MCP server.

- [x] Replace in-process execution and post-completion timing with the child-process runner.
- [x] Enforce aggregate output bytes after serialization.
- [x] Reuse the process-wide gate across service instances.
- [x] Preserve descriptor, registration, input, and validation-status checks.
- [ ] Run typecheck and the full calculation service tests locally.

### Task 4: Security documentation and phase tracking

**Files:**
- Create: docs/adr/0007-isolated-calculation-processes.md
- Create: docs/verification/PHASE_6_VERIFICATION.md
- Modify: ROADMAP.md
- Modify: MASTERPLAN.md
- Modify: README.md
- Modify: API_REFERENCE.md
- Modify: docs/architecture/SECURITY_MODEL.md
- Modify: docs/architecture/TESTING_STRATEGY.md
- Modify: docs/README.md
- Modify: tests/README.md

- [x] Record process isolation, resource limits, error redaction, and OS-memory caveats.
- [x] Update phase status without marking unverified checks as complete.
- [ ] Run npm run check and record actual environment, command output, and exit code.

## Verification status

The GitHub branch contains the implementation and test additions. No local Node test, typecheck, or build command has been run in this editing environment. Keep the verification checklist open until fresh local command output is recorded.
