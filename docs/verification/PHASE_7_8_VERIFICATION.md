# Phase 7–8 Verification Checklist

The consolidated Phase 7–8 implementation is prepared on feat/phase-7-8-protocol-cloud-run. This checklist distinguishes committed implementation from local and hosted verification. Do not mark a command or staging gate complete without fresh output.

## Environment record

| Item | Value |
|---|---|
| Verification date/time | Pending |
| Git commit | Pending |
| Node.js version | Pending |
| npm version | Pending |
| Docker version | Pending |
| gcloud version/account | Pending |
| Cloud project and region | Pending |
| Cloud Run service/revision | Not deployed |
| Container image digest | Pending |

## Phase 7 implementation checklist

- [x] Real Streamable HTTP initialize handshake test.
- [x] tools/list test over a separate stateless request.
- [x] Assert all five registered tool names.
- [x] tools/call discovery operation and structured result assertion.
- [x] Health/readiness and drain-state integration tests.
- [x] Host/Origin guards remain enforced on MCP routes.
- [x] MCP Inspector and TypeScript client examples.
- [ ] Run focused HTTP integration tests.
- [ ] Run full typecheck, tests and build.

## Phase 8 implementation checklist

- [x] Multi-stage Dockerfile.
- [x] Production-only runtime dependencies.
- [x] Non-root runtime user.
- [x] .dockerignore excludes local dependencies, tests, docs and environment files.
- [x] Docker health check.
- [x] Cloud Run service YAML template.
- [x] Private-by-default PowerShell deploy workflow.
- [x] Startup and liveness probes.
- [x] CPU, memory, concurrency, timeout and instance limits.
- [x] Safe structured request logging.
- [x] Graceful shutdown and readiness withdrawal.
- [x] Hosted MCP smoke test including an actual calculation.
- [x] Monitoring and rollback runbook.
- [ ] Build the Docker image locally.
- [ ] Start the image and verify /healthz and /readyz.
- [ ] Run the MCP smoke test against the local container.
- [ ] Deploy the service to a real Google Cloud staging project.
- [ ] Confirm Cloud Run IAM authentication and service configuration.
- [ ] Run the authenticated hosted smoke test.
- [ ] Review Cloud Monitoring metrics and structured logs.
- [ ] Record last-known-good revision and rollback command.

## Required local commands

Run from a clean repository checkout:

~~~powershell
npm run typecheck
npm test
npm run build
npm run check
~~~

Record the output and exit code:

| Command | Date/time | Exit code | Notes |
|---|---|---:|---|
| npm run typecheck | Pending | — | |
| npm test | Pending | — | Include MCP HTTP integration tests. |
| npm run build | Pending | — | Confirm dist/main.js and worker output. |
| npm run check | Pending | — | Full project gate. |

## Local Docker verification

Build the image:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:phase-7-8 .
~~~

Start it:

~~~powershell
docker run --rm -d --name quanti-fi-mcp-phase-7-8 -p 8080:8080 -e HOST=0.0.0.0 -e MCP_ALLOWED_HOSTS=127.0.0.1:8080 quanti-fi-mcp:phase-7-8
~~~

Verify probe endpoints and run protocol/calculation smoke:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
$env:MCP_SMOKE_URL = "http://127.0.0.1:8080"
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_URL
docker stop quanti-fi-mcp-phase-7-8
~~~

Record the image ID/digest, runtime user, probe output, and smoke-test result. Do not mark Docker validation complete based on a successful image build alone.

## Cloud Run staging verification

Prerequisites include a Google Cloud project with billing, enabled Cloud Run and Artifact Registry APIs, active gcloud authentication, Docker, and suitable IAM permissions.

Deploy:

~~~powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

Record:
- service URL and generated revision;
- immutable container image digest and source commit;
- CPU, memory, concurrency, timeout, and scaling values;
- startup/liveness probe configuration;
- IAM policy confirming unauthenticated access is disabled;
- authenticated MCP smoke-test output;
- Cloud Monitoring request, latency, CPU, memory and instance observations;
- structured-log review confirming no financial payloads or credentials;
- last-known-good revision and tested rollback command.

A skipped smoke test, a deployment without authentication confirmation, or a template-only review does not satisfy the staging gate.

## Phase gate

Phase 7 is verified only after npm run check passes and the protocol integration test is reviewed. Phase 8 is verified only after the container is built and tested locally, a real private Cloud Run staging revision is deployed, the authenticated smoke test passes, telemetry is reviewed, and rollback is ready.

No Cloud Run staging environment was available to this implementation change. Staging evidence therefore remains pending.
