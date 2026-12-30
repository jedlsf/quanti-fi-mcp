# Deployment Architecture

## Target and deployment state

Google Cloud Run is the hosted target for the stateless Streamable HTTP service. The repository now contains a Dockerfile, Cloud Run service template, Windows PowerShell deployment script, and staging smoke test. **A live Cloud Run service is not created or implied by these files.** Deployment requires the operator's Google Cloud project, billing, APIs, IAM permissions, Docker, and authenticated gcloud context.

The staging service is IAM-authenticated. Phase 8 does not grant public unauthenticated access. Any change to public access belongs in Phase 9 after an explicit authentication, privacy, and abuse-control review.

## Container contract

The multi-stage Dockerfile builds with Node 24 Alpine, runs npm ci in the build stage, compiles TypeScript, installs production dependencies only in the runtime stage, and runs as the unprivileged node user. The image includes a Docker liveness health check for /healthz.

The process binds to 0.0.0.0 and uses the PORT environment variable supplied by Cloud Run. Do not hardcode a production listening port or bind the service only to localhost. The local default remains 127.0.0.1:8080.

For reproducible production builds, pass a digest-pinned Node base image through the Dockerfile NODE_IMAGE build argument. The checked-in default node:24-alpine is convenient for local validation and staging; a mutable tag is not a substitute for an immutable production base.

Build locally:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:local .
~~~

## Cloud Run resource profile

The staging template and deploy script use the following conservative baseline:

| Setting | Staging value | Reason |
|---|---:|---|
| CPU | 1 vCPU | Predictable small-service baseline. |
| Memory | 1 GiB | Container-level limit includes parent, four possible calculation workers, native memory, and runtime overhead. |
| Request concurrency | 4 | Aligns the Cloud Run request concurrency with the process-wide calculation admission budget. |
| Maximum instances | 5 | Bounds horizontal scale and spend. |
| Minimum instances | 0 | Allows scale-to-zero staging. |
| Request timeout | 60 seconds | The calculation itself remains bounded by the much shorter 2.5-second parent deadline. |
| Startup probe | GET /readyz | Confirms the HTTP listener is ready before the instance serves traffic. |
| Liveness probe | GET /healthz | Detects an unresponsive process so the platform can restart it. |

The calculation worker's 64 MiB V8 old-space option is not a total RSS or native-memory limit. The 1 GiB container limit is the outer memory boundary; production sizing must be revisited against observed Cloud Monitoring metrics and adversarial load. Cloud Run sends SIGTERM before its termination window; the service marks itself not-ready, stops accepting new connections, closes idle sockets, drains active requests, and force-closes remaining connections after eight seconds.

Cloud Run startup and liveness endpoints are HTTP/1 endpoints and are externally reachable as platform probe paths. They return only a small fixed status document. /healthz and /readyz bypass Host/Origin checks intentionally; every application/MCP route remains protected.

## Configuration

See .env.example and src/config/env.ts. Configuration is parsed once at startup and invalid values fail closed.

For Cloud Run:
- Set HOST=0.0.0.0.
- Let the platform inject PORT.
- Set MCP_ALLOWED_HOSTS to the exact service hostname after the service URL is known.
- Set MCP_ALLOWED_ORIGINS only to exact approved browser origins. Non-browser clients without Origin are supported.
- Keep MCP_ENDPOINT_PATH=/mcp.
- Keep LOG_LEVEL at info or higher in production.
- Do not put credentials or identity tokens in the environment file. Use Cloud Run IAM and platform identity.

The PowerShell deployment script initially uses a temporary bootstrap Host value so the private service can start and answer probes, then updates the service with the exact generated hostname before running the authenticated smoke test. Its temporary environment file is deleted at script exit.

## Deployment workflow

Prerequisites:
- A Google Cloud project with billing enabled.
- Cloud Run and Artifact Registry APIs enabled.
- Docker and gcloud installed and authenticated.
- Permission to create Artifact Registry repositories, push images, deploy Cloud Run services, update service configuration, and act as the configured runtime service account where applicable.
- A clean, committed Git working tree.

From the repository root on Windows PowerShell:

~~~powershell
.scriptsdeploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

The script:
1. Uses the current Git commit's short SHA as the image tag.
2. Creates the Artifact Registry Docker repository if it does not exist.
3. Builds a linux/amd64 image and pushes it.
4. Deploys a private staging service with startup/liveness probes and bounded instance/resource settings.
5. Reads the generated service URL and updates MCP_ALLOWED_HOSTS to its exact hostname.
6. Obtains an identity token for the service audience and runs scripts/mcp-smoke-test.mjs.
7. Restores any prior smoke-test environment variables and removes its temporary deployment environment file.

Use -AllowedOrigins with a comma-separated list of exact browser origins when browser clients need them. Use -NodeImage with a digest-pinned base image for immutable production build inputs. Use -SkipSmokeTest only when you intend to run the smoke test manually; it does not make the deployment verified.

The declarative template is deploy/cloud-run/service.yaml. Replace its project, region, image, and SERVICE_HOST placeholders before applying it. Keep the service IAM-restricted and do not create an allUsers invoker binding for Phase 8.

## Staging smoke test

The smoke test verifies:
- GET /healthz and GET /readyz.
- MCP initialize negotiation for protocol version 2025-06-18.
- tools/list returns all five expected tools.
- quanti_fi_get_info identifies the QuantiFi server and reports calculation execution available.
- quanti_fi_calculate executes the registered BF.RATIO operation through the isolated child-process path.

It accepts MCP_SMOKE_URL and optional MCP_SMOKE_TOKEN environment variables. It uses Node's built-in fetch and introduces no package dependency.

## Monitoring and alerting

Cloud Run publishes built-in metrics to Cloud Monitoring, including request count, request latency, container CPU utilization, container memory utilization, and instance count. Review these metrics by service and revision. Recommended staging alerts:
- sustained 5xx rate or repeated instance restarts;
- p95 request latency rising above the expected MCP interaction budget;
- container memory approaching its configured limit;
- instance count reaching the configured maximum;
- sustained request volume approaching the per-instance rate-limit budget.

Use structured JSON stdout logs to filter http_request records by severity, route class, status code, and request ID. Logs intentionally omit raw payloads, formula IDs, financial values, remote IP addresses, headers, and credentials. Do not add payload logging to diagnose a failing formula.

## Rollback

List recent revisions:

~~~powershell
gcloud run revisions list --service <service-name> --region <region> --project <project-id>
~~~

Route all traffic back to a last-known-good revision:

~~~powershell
gcloud run services update-traffic <service-name> --to-revisions <revision-name>=100 --region <region> --project <project-id>
~~~

Keep the image digest and commit SHA recorded with each staging revision. Do not delete the last-known-good image until the rollback window has passed.

## Release gates

Before promoting a staging revision:
- Record npm run check output and a successful production build.
- Build and start the Docker image locally.
- Verify /healthz and /readyz.
- Run the complete MCP protocol smoke test, including an actual calculation call.
- Verify the Cloud Run service remains IAM-authenticated.
- Review logs for absence of financial inputs/results and credentials.
- Review error rate, latency, memory, CPU, and instance metrics.
- Confirm the last-known-good revision and rollback command are recorded.

The Phase 7–8 verification checklist is docs/verification/PHASE_7_8_VERIFICATION.md. A checked-in template or deployment script is not evidence that a real staging deployment succeeded.
