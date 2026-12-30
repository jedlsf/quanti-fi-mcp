# ADR 0008: Containerized Deployment on Google Cloud Run

- Status: Accepted for implementation
- Date: 2026-12-30
- Scope: QuantiFi MCP Phase 8

## Context

The service currently supports local stdio and stateless Streamable HTTP. Hosted execution requires a reproducible container, bounded platform resources, a startup/liveness model, safe shutdown, deployment instructions, a smoke test, monitoring guidance, and a rollback process.

Phase 6 isolates each calculation in a child process and bounds V8 old-space, but that is not a total process-memory or operating-system boundary. Hosted execution must apply an outer CPU and memory quota. The application-level rate limiter and concurrency gate are per Node process, so instance count and per-instance request concurrency must also be controlled.

The initial hosted environment must not become publicly accessible simply because an endpoint exists. Public authentication and abuse protection are reserved for Phase 9.

## Decision

Use a multi-stage Node 24 Alpine Docker image and Google Cloud Run as the initial hosted target.

The runtime image:
- installs production dependencies only;
- copies compiled dist output from the build stage;
- runs as the unprivileged node user;
- binds HTTP to 0.0.0.0 and the platform-provided PORT;
- includes a Docker liveness check for /healthz.

The Cloud Run staging profile:
- one vCPU and 1 GiB container memory;
- request concurrency four;
- maximum five instances and minimum zero;
- 60-second request timeout;
- startup probe at /readyz and liveness probe at /healthz;
- IAM-required invocation with no unauthenticated binding.

The application exposes /healthz as a minimal liveness status and /readyz as a readiness status that becomes false during graceful shutdown. Both endpoints bypass Host/Origin validation for platform probes and disclose no internal configuration. Every MCP/application route retains Host/Origin guards.

On SIGTERM, the process marks itself not-ready, stops accepting new connections, closes idle keep-alive sockets, drains existing requests, and force-closes remaining connections after eight seconds.

Deployments use an image tag derived from the source commit. The PowerShell workflow updates the exact Host allowlist after discovering the generated service hostname, then performs an identity-token-authenticated MCP protocol and calculation smoke test.

Structured HTTP logs include only severity, generated request ID, method, route class, status and duration. Payloads and credentials are not logged.

## Alternatives considered

1. **Google Cloud Run — selected.** Provides a managed stateless container runtime, resource limits, service-level IAM, built-in metrics, revision history, and rollback.
2. **Self-managed VM or Kubernetes — deferred.** Adds ongoing cluster/host management and operational surface not required by the initial MCP service.
3. **Public unauthenticated Cloud Run service — rejected for Phase 8.** A deployed endpoint is not itself authorization. Public access requires a separate Phase 9 decision on client authentication, abuse controls, privacy, and rate limiting.
4. **Persistent calculation worker pool — rejected.** Phase 6 intentionally uses one terminable child process per calculation to avoid state reuse and improve fault isolation.

## Consequences

- Container builds and staging deployment require Docker, gcloud, Artifact Registry, Cloud Run APIs, billing, and suitable IAM permissions.
- Cloud Run memory/CPU limits provide an outer process boundary; they must not be confused with the worker's 64 MiB V8 old-space setting.
- Per-instance rate limiting is not global. A future public deployment may need an API gateway or shared distributed limiter.
- The private staging endpoint is not directly suitable as a public ChatGPT connection until Phase 9 access policy is approved.
- A real staging deployment and smoke-test evidence remain environment-specific and cannot be inferred from repository files.

## Non-goals

- Public ChatGPT listing or public endpoint exposure.
- Persistent databases, calculation history, authentication accounts, or user data storage.
- Custom business metrics that include financial values.
- Changes to CI, release workflows, npm package versions, or formula coverage.
