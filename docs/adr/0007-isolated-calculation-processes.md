# ADR 0007: Isolated Calculation Processes and Shared Resource Admission

- Status: Accepted
- Date: 2026-12-30

## Context

The Phase 5 calculation service measured elapsed time only after a QuantiFi method returned. Synchronous work could block the event loop, so the elapsed check could not interrupt it. In addition, stateless HTTP creates a fresh MCP server for each incoming request; a concurrency counter scoped to an individual service instance could therefore be multiplied by concurrent requests.

## Decision

1. Execute each calculation in a fresh Node child process using the compiled calculation-worker entrypoint.
2. Send one strict JSON request containing only the exact formula ID and normalized JSON input object.
3. Resolve the formula ID only through the worker's statically imported default executor registry. No dynamic imports, reflection, caller-selected API path, or arbitrary code execution is permitted.
4. Use JSON IPC serialization. Ignore child stdout and stderr.
5. Copy only required operating-system path and temporary-directory environment variables into the child. Do not inherit application secrets or arbitrary runtime options.
6. Enforce a 2,500 ms parent-side wall-clock deadline that includes worker startup. Terminate the child on timeout, malformed IPC, duplicate response, or process error.
7. Bound normalized input JSON to 16,384 bytes, aggregate serialized output to 131,072 bytes, worker V8 old-space to 64 MiB, and active calculations to four per Node process.
8. Use a shared process-wide execution gate. HTTP composition also shares one calculation-service instance across its per-request MCP server instances.
9. Accept only one success envelope containing ok and result, or one failure envelope containing ok and a stable allowlisted error code. Do not forward exception messages, causes, details, or stack traces.
10. Keep the existing Phase 5 formula registrations and validation disclosures unchanged.

## Consequences

Synchronous calculation work can be stopped without waiting for the parent event loop to regain control. Each calculation pays process startup cost, but isolation and a simple lifecycle are preferred over a persistent pool at the current low concurrency limit.

The 64 MiB value limits the V8 old-generation heap, not total process RSS, native allocations, external buffers, or operating-system memory. Deployment-level CPU and memory quotas remain separate controls for the hosting phase.

Custom formula registries require an explicitly supplied runner that implements the same trusted execution contract; the built-in worker intentionally exposes only the default static registry.
