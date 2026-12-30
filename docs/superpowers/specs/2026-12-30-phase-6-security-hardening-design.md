# Phase 6: Security Hardening, Resource Isolation, and Adversarial Coverage

- Status: Accepted for implementation
- Date: 2026-12-30
- Scope: QuantiFi MCP Phase 6

## Problem

Phase 5 added a deliberately narrow static calculation surface, but its elapsed-time check ran only after the SDK operation completed. Synchronous CPU-bound code could therefore block the event loop and could not be interrupted by that check. In addition, the concurrency counter lived inside each calculation-service instance. Stateless HTTP constructs a new MCP server for each request, so a service-local counter did not enforce a process-wide ceiling.

The Phase 6 boundary must preserve static formula authorization while making each calculation independently terminable and keeping resource limits meaningful across concurrent HTTP requests.

## Goals

1. Execute each formula in a fresh child process with a hard parent-enforced deadline.
2. Keep the worker protocol to one JSON message containing only a stable formula ID and normalized JSON inputs.
3. Resolve formula IDs only against the statically imported default executor registry in the child.
4. Suppress worker stdout/stderr, use an allowlisted environment, and return stable error codes only.
5. Bound normalized inputs, aggregate outputs, V8 old-space, wall-clock execution, and total concurrent calculations.
6. Share the concurrency admission gate across service instances in the same Node process.
7. Add adversarial coverage for runaway synchronous work, malformed IPC, oversized output, and error redaction.
8. Keep the four Phase 5 formula registrations and public package version unchanged.

## Decisions

### One child process per calculation

Use Node child_process.fork with the compiled calculation-worker entrypoint. A child process provides a separate process and V8 instance that the parent can terminate. A persistent pool would reduce startup overhead but would add worker lifecycle, recycling, queue, stale-state, and fault-containment complexity. A worker thread would share the parent process and would not provide the same process/address-space boundary.

Each child receives a strict JSON IPC request with only formulaId and inputs. It does not receive a module path, import path, export name, member name, source expression, or command string. The worker looks up the exact formula ID in createDefaultFormulaExecutorRegistry; no dynamic import, reflection, or caller-selected dispatch is introduced.

### Fixed resource budgets

- Normalized input JSON: 16,384 UTF-8 bytes.
- Concurrent calculations per Node process: 4.
- Hard wall-clock deadline: 2,500 ms, including process startup and IPC.
- Aggregate JSON result: 131,072 UTF-8 bytes.
- Worker V8 old-space: 64 MiB.

The worker memory option limits the V8 old-generation heap only. It is not a total resident-set-size limit and does not replace operating-system or container memory/CPU quotas. Those deployment controls remain outside Phase 6.

The limits are fixed in reviewed server code, not supplied by an MCP caller or environment configuration.

### Shared admission gate

A module-level execution gate is shared by all calculation-service instances in the Node process. HTTP composition also creates the application calculation service once per HTTP server and injects it into each per-request MCP server. The gate therefore remains effective across simultaneous stateless HTTP requests and independently created services.

The gate rejects excess work immediately; it does not queue an unbounded backlog.

### Worker protocol and errors

The parent accepts exactly one response envelope. Success contains only ok and result. Failure contains only ok and a stable allowlisted code. Additional properties, duplicate messages, missing responses, unexpected exits, and transport errors fail closed.

Worker exceptions are never serialized as messages, stack traces, causes, or details. The parent maps known worker error codes to fixed public messages. Raw worker stdout and stderr are ignored.

### Process environment

The child receives only a small allowlist of operating-system path and temporary-directory variables. Application secrets, tokens, arbitrary NODE_OPTIONS, and unrelated environment configuration are not copied to the worker.

## Non-goals

- Adding formula registrations or changing QuantiFi calculation semantics.
- Creating a persistent worker pool or background queue.
- Claiming a total operating-system memory limit from the V8 heap setting.
- Adding container, Cloud Run, or deployment-level quotas.
- Changing npm package versions, lockfiles, or release workflows.
- Changing logging or adding persistence.

## Acceptance criteria

- Parent deadline kills a child that blocks synchronously.
- Process admission never exceeds four calculations across calculation-service instances in one Node process.
- Parent rejects malformed, duplicate, or unexpected IPC responses.
- Parent rejects result envelopes larger than 131,072 bytes.
- Worker receives only an exact static formula ID and normalized JSON inputs.
- Public worker errors never expose raw diagnostic text.
- Existing direct SDK parity and descriptor-to-registry checks remain intact.
- Documentation clearly distinguishes V8 heap limits from total process memory limits.
- Fresh typecheck, test, build, and full-check evidence is recorded before Phase 6 is marked verified.
