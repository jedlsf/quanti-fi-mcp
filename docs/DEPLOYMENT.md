# Deployment Guide

## Deployment state

The repository contains a Dockerfile, a Cloud Run service template, a Windows PowerShell deployment script, and a protocol/calculation smoke test.

**These files do not mean that a Cloud Run service has been deployed.** The checked-in workflow is for private staging and keeps IAM authentication enabled. It does not grant unauthenticated access.

A public plugin deployment needs a separate authentication and abuse-control decision. See [Plugin Release](PLUGIN_RELEASE.md).

## Local HTTP server

Build and run from the repository root:

~~~powershell
npm ci
npm run check
npm run build
npm start
~~~

The default address is `http://127.0.0.1:8080`. The MCP endpoint is `/mcp`; probes are `/healthz` and `/readyz`.

For local HTTP connections, the default Host and Origin allowlists are derived from `PORT`. For other host values, configure the exact allowlists.

## Local Docker validation

Build the image:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:local .
~~~

Start it:

~~~powershell
docker run --rm -d --name quanti-fi-mcp-local -p 8080:8080 -e HOST=0.0.0.0 -e MCP_ALLOWED_HOSTS=127.0.0.1:8080 quanti-fi-mcp:local
~~~

Check probes and run the smoke test:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
$env:MCP_SMOKE_URL = "http://127.0.0.1:8080"
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_URL
docker stop quanti-fi-mcp-local
~~~

The smoke test negotiates MCP initialization, lists tools, calls `quanti_fi_get_info`, and executes `BF.RATIO`. It does not authenticate to or deploy a hosted service.

## Cloud Run staging prerequisites

- A Google Cloud project with billing enabled.
- Cloud Run and Artifact Registry APIs enabled.
- Docker installed and able to build `linux/amd64` images.
- Google Cloud CLI installed and authenticated.
- Permissions to create/push Artifact Registry images and deploy/update Cloud Run services.
- A clean, committed Git working tree.

The service uses a dedicated runtime identity with only the permissions required by the application. Do not grant the service broad project roles for convenience.

## Deploy private staging from Windows PowerShell

From the repository root:

~~~powershell
gcloud auth login
gcloud config set project <project-id>
.\scripts\deploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

For exact permitted browser origins:

~~~powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId <project-id> -Region <region> -AllowedOrigins "https://client.example.com,https://app.example.com"
~~~

The deployment script:

1. Uses the current Git commit's short SHA as an image tag.
2. Creates the Artifact Registry Docker repository if it does not exist.
3. Builds a Linux AMD64 image and pushes it to Artifact Registry.
4. Deploys the Cloud Run service with unauthenticated access disabled.
5. Reads the Cloud Run hostname and updates the Host allowlist.
6. Obtains an identity token for the service audience.
7. Runs the MCP protocol and calculation smoke test.

Use `-NodeImage` with a digest-pinned base image for immutable production build inputs. The default `node:24-alpine` tag is convenient for staging but is not an immutable base reference.

Use `-SkipSmokeTest` only when you intend to run the smoke test manually. A skipped test is not a verified deployment.

## Cloud Run resource profile

| Setting | Staging value |
|---|---:|
| CPU | 1 vCPU |
| Memory | 1 GiB |
| Request concurrency | 4 |
| Minimum instances | 0 |
| Maximum instances | 5 |
| Request timeout | 60 seconds |
| Startup probe | `GET /readyz` |
| Liveness probe | `GET /healthz` |
| Authentication | IAM required |

The 1 GiB container limit is the outer memory boundary for the main process, child processes, native allocations, and runtime overhead. The worker's 64 MiB V8 old-space setting is not a total memory cap.

The checked-in template is `deploy/cloud-run/service.yaml`. Replace its project, region, image, and service-host values before applying it. The template does not grant the `allUsers` principal Cloud Run Invoker.

## Configuration for hosted service

- Set `HOST=0.0.0.0`.
- Let Cloud Run provide `PORT`.
- Set `MCP_ALLOWED_HOSTS` to the exact service hostname.
- Set `MCP_ALLOWED_ORIGINS` only to exact approved browser origins.
- Keep `MCP_ENDPOINT_PATH=/mcp`.
- Use `LOG_LEVEL=info` or higher in production.
- Do not put service credentials or identity tokens into the environment file.
- Keep staging IAM-authenticated.

The Node HTTP middleware checks Host and Origin hostnames. The MCP transport performs an additional exact check, including ports and Origin schemes.

## Health checks and shutdown

- `/healthz` returns a minimal liveness response while the process can respond.
- `/readyz` returns 200 after the listener starts and 503 when shutdown begins.
- Both fixed probe paths bypass Host/Origin checks for platform health probes.
- All MCP and ordinary application routes remain protected.
- On SIGTERM or SIGINT, the service withdraws readiness, stops accepting new connections, closes idle connections, drains active requests, and force-closes remaining connections after a bounded interval.

Do not turn these probe paths into a dependency-status or diagnostic API.

## Monitoring

Review Cloud Run metrics for request count, request latency, container CPU, container memory, and instance count.

Recommended alert coverage:

- Repeated 5xx responses or container restarts.
- Sustained p95 latency or timeouts.
- Memory approaching the configured limit.
- CPU saturation.
- Instance count reaching the configured maximum.

Structured logs include severity, request ID, method, route class, status, and duration. They deliberately omit financial values, formula IDs, request bodies, authorization values, cookies, remote addresses, and stack traces.

## Rollback

List revisions:

~~~powershell
gcloud run revisions list --service <service-name> --region <region> --project <project-id>
~~~

Move traffic to a known-good revision:

~~~powershell
gcloud run services update-traffic <service-name> --to-revisions <revision-name>=100 --region <region> --project <project-id>
~~~

Record the image digest, source commit, service revision, smoke-test result, and rollback target for each rollout. Keep the last known-good image available during the rollback window.

## Staging acceptance

A staging deployment is accepted only when:

1. The image builds and starts locally.
2. Local health/readiness probes and the full MCP smoke test pass.
3. The deployment uses the documented CPU, memory, concurrency, timeout, instance, and probe settings.
4. IAM authentication is confirmed to be required.
5. The authenticated hosted MCP smoke test passes.
6. Monitoring and structured logs are reviewed.
7. Logs contain no request payloads, financial values, or credentials.
8. A known-good revision and rollback command are recorded.

A deployment template, successful image build, or successful deploy command alone does not prove that all staging checks passed.
