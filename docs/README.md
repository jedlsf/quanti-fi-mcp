# Documentation Index

## Architecture
- architecture/OVERVIEW.md — responsibilities, discovery and calculation request flow.
- architecture/REPOSITORY_STRUCTURE.md — exact folder tree and ownership.
- architecture/FORMULA_CATALOG_INTEGRATION.md — QuantiFi 0.2.0 catalogue schema and discovery policy.
- architecture/MCP_TOOL_CONTRACTS.md — discovery and calculation tools, inputs, errors, and availability.
- architecture/SECURITY_MODEL.md — threat model, Host/Origin, process isolation, privacy, and resource controls.
- architecture/TESTING_STRATEGY.md — Vitest layers, MCP protocol integration, staging smoke, and adversarial tests.
- architecture/DEPLOYMENT.md — Docker and Cloud Run staging deployment architecture.
- CLIENT_EXAMPLES.md — MCP Inspector, stdio, HTTP, and TypeScript client examples.

## Cloud Run
- ../deploy/cloud-run/service.yaml — private staging service template with probes and resource settings.
- ../deploy/cloud-run/OPERATIONS.md — deployment, smoke tests, monitoring, and rollback.
- ../scripts/deploy-cloud-run.ps1 — Windows PowerShell staging deployment workflow.
- ../scripts/mcp-smoke-test.mjs — authenticated Streamable HTTP protocol and calculation smoke test.

## Architecture decisions
- adr/0001-mcp-sdk-v2-streamable-http.md
- adr/0002-quanti-fi-source-of-truth.md
- adr/0003-stateless-precision-safe-boundary.md
- adr/0004-discovery-before-execution.md
- adr/0005-precision-safe-wire-adapters.md
- adr/0006-static-calculation-execution.md
- adr/0007-isolated-calculation-processes.md
- adr/0008-cloud-run-container-deployment.md

## Project plans
- superpowers/specs/2026-12-30-quanti-fi-mcp-design.md
- superpowers/plans/2026-12-30-quanti-fi-mcp-architecture.md
- superpowers/specs/2026-12-30-mcp-sdk-catalogue-discovery-design.md
- superpowers/plans/2026-12-30-mcp-sdk-catalogue-discovery.md
- superpowers/specs/2026-12-30-phase-4-precision-safe-adapters-design.md
- superpowers/plans/2026-12-30-phase-4-precision-safe-adapters.md
- superpowers/specs/2026-12-30-phase-5-typed-calculation-execution-design.md
- superpowers/plans/2026-12-30-phase-5-typed-calculation-execution.md
- superpowers/specs/2026-12-30-phase-6-security-hardening-design.md
- superpowers/plans/2026-12-30-phase-6-security-hardening.md
- superpowers/specs/2026-12-30-phase-7-8-protocol-cloud-run-design.md
- superpowers/plans/2026-12-30-phase-7-8-protocol-cloud-run.md

## Verification
- verification/PHASE_4_VERIFICATION.md — open local verification gate for merged Phase 4.
- verification/PHASE_6_VERIFICATION.md — open local verification gate for merged Phase 6 and process isolation.
- verification/PHASE_7_8_VERIFICATION.md — protocol, container, and staging verification gate for Phases 7–8.
- Phase 5 verification also remains open until fresh local checks are recorded.

See root README.md, API_REFERENCE.md, AGENTS.md, MASTERPLAN.md and ROADMAP.md.
