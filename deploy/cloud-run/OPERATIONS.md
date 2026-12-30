# Cloud Run Staging Operations

## Scope and security posture

This guide operates the private staging service only. The deployment script uses --no-allow-unauthenticated and does not grant the allUsers principal Cloud Run Invoker. Keep staging IAM-authenticated. Public MCP access, public listing, and the final authentication/abuse model are Phase 9 decisions.

The service is stateless and has no database or user credentials. The default staging identity should have no additional application permissions. Use a dedicated runtime service account if the project requires one.

## Prerequisites

- Google Cloud project with billing enabled.
- Cloud Run and Artifact Registry APIs enabled.
- gcloud authenticated to an account with permission to create/push Artifact Registry images and deploy/update Cloud Run services.
- Docker installed and able to build linux/amd64 images.
- Node.js supported by package.json.
- Clean, committed Git working tree.

The script creates the Docker Artifact Registry repository when it does not exist. The deployer needs the relevant Artifact Registry permissions in addition to Cloud Run deployment and service-account-use permissions.

## Deploy staging from Windows PowerShell

From the repository root:

~~~powershell
gcloud auth login
gcloud config set project <project-id>

.scriptsdeploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

Optional exact browser origins:

~~~powershell
.scriptsdeploy-cloud-run.ps1 -ProjectId <project-id> -Region <region> -AllowedOrigins "https://client.example.com,https://app.example.com"
~~~

The script tags the image with the current Git commit's short SHA, builds for linux/amd64, pushes it to Artifact Registry, and deploys these service settings:

| Setting | Value |
|---|---:|
| CPU | 1 vCPU |
| Memory | 1 GiB |
| Request concurrency | 4 |
| Maximum instances | 5 |
| Minimum instances | 0 |
| Request timeout | 60 seconds |
| Startup probe | GET /readyz |
| Liveness probe | GET /healthz |
| Authentication | IAM required |

After the initial deploy, the script reads the Cloud Run service hostname and updates MCP_ALLOWED_HOSTS to that exact value. It then obtains an identity token with the service URL as its audience and runs the protocol/calculation smoke test. The temporary environment file and smoke-test token variables are removed/restored at script exit.

Use -NodeImage with a digest-pinned image reference for reproducible deployment inputs. The default node:24-alpine tag is a convenient staging default, not a guarantee of immutable base-image content.

Use -SkipSmokeTest only when you intend to perform the smoke test yourself. It skips validation and must not be recorded as a successful staging gate.

## Manual smoke test

For a service already deployed and IAM-protected:

~~~powershell
$env:MCP_SMOKE_URL = "https://<service-host>"
$env:MCP_SMOKE_TOKEN = (gcloud auth print-identity-token --audiences=$env:MCP_SMOKE_URL)
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_TOKEN
Remove-Item Env:MCP_SMOKE_URL
~~~

The script checks /healthz, /readyz, MCP initialize, tools/list, quanti_fi_get_info, and one BF.RATIO calculation. It uses Node's built-in fetch and has no additional npm dependencies.

## Declarative service template

deploy/cloud-run/service.yaml is a template. Replace:
- REGION with the Artifact Registry region.
- PROJECT_ID with the Google Cloud project ID.
- ARTIFACT_REPOSITORY with the repository name.
- IMMUTABLE_COMMIT_SHA with the image tag or digest.
- SERVICE_HOST with the exact generated Cloud Run hostname.

The template sets the same resource limits and health probes as the deployment script. Keep the IAM policy private when applying it. The manifest does not grant invoker permissions.

## Health and shutdown

- /readyz returns 200 after the HTTP listener starts and 503 once graceful shutdown begins.
- /healthz returns a minimal 200 liveness status while the process can respond.
- Both probe endpoints bypass Host/Origin checks, because platform probes use their own request host. They disclose no internal configuration.
- MCP and other application paths remain protected by exact Host/Origin validation.
- On SIGTERM or SIGINT, the process marks itself not-ready, closes the listener, closes idle connections, drains active connections, and force-closes remaining connections after eight seconds.

The startup probe uses /readyz. The liveness probe uses /healthz. Do not use these endpoints as a public diagnostic or dependency-status API.

## Monitoring

Cloud Run emits built-in metrics to Cloud Monitoring. Review the Cloud Run service/revision metrics for:
- request count and request latency;
- container CPU utilization;
- container memory utilization;
- instance count and scaling behavior.

Recommended alert coverage:
- 5xx response rate and repeated container restarts;
- p95 latency and sustained timeout spikes;
- memory approaching the 1 GiB container limit;
- CPU saturation;
- instance count at the configured maximum.

Use structured stdout logs to filter by severity, request ID, route class and status. Current log records do not include request bodies, formula identifiers, financial values, authorization headers, cookies, remote IP addresses or stack traces.

Do not add raw financial payload logging when investigating a failure. Reproduce locally with synthetic inputs or use stable error codes and request IDs.

## Rollback

List recent revisions:

~~~powershell
gcloud run revisions list --service <service-name> --region <region> --project <project-id>
~~~

Move all traffic to the last known good revision:

~~~powershell
gcloud run services update-traffic <service-name> --to-revisions <revision-name>=100 --region <region> --project <project-id>
~~~

Record the current revision, image tag/digest, source commit, and smoke-test result before a rollout. Keep the previous immutable image available throughout the rollback window.

## Operational acceptance

A staging deployment is accepted only after:
1. Docker build and local container probes succeed.
2. The deployment script reports the image and service URL.
3. The authenticated MCP smoke test passes.
4. Cloud Run reports the intended CPU, memory, concurrency, instance limits, timeout, and probes.
5. The service remains IAM-authenticated.
6. Cloud Monitoring metrics and structured logs are visible.
7. Logs contain no financial input/output or credential data.
8. A known-good revision and rollback command are recorded.

A template, image build, or successful deployment command by itself is not sufficient evidence of the complete Phase 8 staging gate.
