# Phase 7–8: MCP Protocol End-to-End and Cloud Run Staging Design

- Status: Accepted for implementation
- Date: 2026-12-30
- Scope: QuantiFi MCP Phases 7 and 8 in one consolidated delivery PR

## Problem

The existing tests cover HTTP validation and application-level tool behavior, but they do not prove the full MCP protocol handshake, tool discovery, and tool invocation through the actual Streamable HTTP transport. The repository also describes Cloud Run as a target without a production container, deployment template, platform probe behavior, operator workflow, hosted smoke test, or rollback guide.

The service already uses stateless Streamable HTTP: every request creates a fresh MCP server and transport, while shared application services preserve process-wide execution controls. The next phase must test that exact lifecycle and make the hosted architecture operable without opening the staging endpoint to unauthenticated traffic.

## Goals

1. Test MCP initialize negotiation over actual HTTP JSON-RPC.
2. Test tools/list and tools/call across independent stateless HTTP requests.
3. Verify the current complete five-tool interface and structured tool output.
4. Provide reproducible MCP Inspector and TypeScript client examples.
5. Build a multi-stage, non-root Node container with production-only runtime dependencies.
6. Expose minimal liveness and readiness endpoints suitable for platform probes.
7. Drain HTTP traffic safely on SIGTERM within the Cloud Run shutdown window.
8. Emit safe structured request telemetry without payloads or credentials.
9. Provide private-by-default Cloud Run staging configuration and a PowerShell deploy workflow.
10. Run a real hosted MCP smoke test, including one isolated calculation call.
11. Document resource controls, IAM, monitoring, rollback, and verification evidence.

## Decisions

- Use MCP protocol version 2025-06-18 in integration and smoke tests.
- Preserve stateless mode and create a new MCP server/transport for each request.
- Use Node's built-in HTTP/fetch APIs for tests and smoke scripts; do not add a client runtime dependency to the server package.
- Build with Node 24 Alpine in a multi-stage Dockerfile and run as the non-root node user.
- Bind to 0.0.0.0 and Cloud Run's PORT environment variable.
- Configure Cloud Run with 1 vCPU, 1 GiB memory, concurrency four, max five instances, min zero, and 60-second request timeout.
- Use /readyz as the startup probe and /healthz as the liveness probe. Readiness probes are not required for the initial GA-compatible configuration.
- Keep Cloud Run IAM authentication enabled.
- Log only generated request ID, method, route class, status and duration, with severity.
- Test local behavior in Vitest; keep real Cloud Run deployment evidence in a separate verification checklist.

## Non-goals

- Public unauthenticated deployment.
- ChatGPT publication or listing.
- Authentication accounts or credential persistence.
- Global rate-limit infrastructure.
- New formula registrations, changes to financial algorithms, or a new package version.
- CI/release workflow changes.

## Acceptance criteria

- The protocol integration test successfully initializes, lists five tools, and calls quanti_fi_get_info across independent HTTP POSTs.
- Health and readiness probes work without revealing internal details; readiness returns 503 during drain.
- MCP routes continue to reject disallowed Host/Origin values.
- Structured logs contain only safe operational metadata.
- The Dockerfile builds and the runtime is non-root with production dependencies only.
- Cloud Run template and script use explicit CPU, memory, concurrency, scale, timeout, and probes.
- Staging remains IAM-restricted and the smoke test performs a calculation through the child-process execution path.
- Docs, roadmap, masterplan, and verification checklist accurately distinguish implementation from executed verification.
