# Phase 7–8: Protocol End-to-End and Cloud Run Staging Implementation Plan

> Consolidated implementation plan for Phases 7 and 8. Keep the entire phase in one reviewed PR.

**Goal:** Prove the MCP protocol end to end, document practical clients, and prepare a secure, resource-bounded Cloud Run staging deployment.

**Design:** docs/superpowers/specs/2026-12-30-phase-7-8-protocol-cloud-run-design.md  
**ADR:** docs/adr/0008-cloud-run-container-deployment.md

## Global constraints

- Preserve stateless Streamable HTTP and per-request MCP server/transport creation.
- Preserve process-wide calculation admission and isolated child execution from Phase 6.
- Keep Host/Origin protections on MCP/application routes.
- Keep health probes minimal and non-sensitive.
- Do not log inputs, outputs, formula IDs, request bodies, secrets, authorization headers, or remote IP addresses.
- Cloud Run staging remains IAM-authenticated.
- Do not change package versions, dependencies, lockfiles, CI, release workflows, or formula registrations.
- Do not claim staging deployment or local checks without fresh evidence.

## Task 1: Protocol-level end-to-end integration

Files:
- Modify tests/integration/http-transport.test.ts.

- [x] Negotiate MCP protocol version through initialize.
- [x] Call tools/list on an independent stateless HTTP request.
- [x] Assert all five current tool names.
- [x] Call quanti_fi_get_info and inspect structuredContent.
- [x] Keep Host/Origin rejection tests on MCP routes.

## Task 2: Liveness, readiness, drain and structured HTTP logs

Files:
- Modify src/server/transport/http.ts.
- Modify src/main.ts.
- Create src/observability/structured-log.ts.
- Create tests/unit/observability/structured-log.test.ts.
- Modify tests/integration/http-transport.test.ts.

- [x] Add minimal /healthz and /readyz paths before Host/Origin middleware.
- [x] Ensure readiness is 200 only after listen and 503 after drain begins.
- [x] Mark the service not-ready before shutdown and close idle connections.
- [x] Drain active requests and force-close remaining sockets after eight seconds.
- [x] Add JSON request logs with a strict field allowlist and LOG_LEVEL filtering.
- [x] Exclude health/readiness probes from completion logs.

## Task 3: Developer client documentation

Files:
- Create docs/CLIENT_EXAMPLES.md.
- Modify README.md, API_REFERENCE.md, docs/README.md, src/server/README.md and src/server/transport/README.md.

- [x] Document local stdio and Streamable HTTP startup.
- [x] Document MCP Inspector workflows.
- [x] Include an official TypeScript client example.
- [x] Document the five-tool API and stateless lifecycle.

## Task 4: Container and Cloud Run configuration

Files:
- Create Dockerfile and .dockerignore.
- Create deploy/cloud-run/service.yaml.
- Create scripts/deploy-cloud-run.ps1.

- [x] Build a multi-stage Node container.
- [x] Run only production dependencies as non-root node.
- [x] Bind HTTP on 0.0.0.0 and honor platform PORT.
- [x] Configure explicit container CPU, memory, request concurrency, scaling, and timeout.
- [x] Configure startup/liveness probes and private IAM access.
- [x] Ensure staging Host validation uses the exact generated service hostname.

## Task 5: Staging smoke test, operations and monitoring

Files:
- Create scripts/mcp-smoke-test.mjs.
- Create deploy/cloud-run/OPERATIONS.md.
- Create docs/adr/0008-cloud-run-container-deployment.md.

- [x] Smoke-test liveness/readiness and MCP initialization.
- [x] Assert complete tool discovery.
- [x] Call server info and one actual calculation.
- [x] Document Cloud Monitoring metrics and operational alert recommendations.
- [x] Document immutable image references and rollback procedures.
- [x] Keep the service private and disclose that staging deployment remains environment-dependent.

## Task 6: Progress documentation and verification

Files:
- Modify ROADMAP.md and MASTERPLAN.md.
- Modify docs/architecture/DEPLOYMENT.md, TESTING_STRATEGY.md, SECURITY_MODEL.md, REPOSITORY_STRUCTURE.md.
- Modify docs/README.md, tests/README.md, AGENTS.md and source README files.
- Create docs/verification/PHASE_7_8_VERIFICATION.md.

- [x] Update implementation status without marking checks as passed.
- [x] Record Docker and Cloud Run staging acceptance steps.
- [ ] Run npm run check and record actual output.
- [ ] Build and test the container locally.
- [ ] Deploy private staging service and record authenticated smoke evidence.
- [ ] Review Cloud Monitoring metrics, logs and rollback readiness.

## Verification status

The GitHub branch contains the implementation, tests, deployment template, scripts, and docs. Local typecheck, tests, build, container build, and actual Cloud Run staging deployment have not been run in this editing environment. Keep verification items open until fresh evidence is recorded in docs/verification/PHASE_7_8_VERIFICATION.md.
