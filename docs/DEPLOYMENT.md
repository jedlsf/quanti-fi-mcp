# Deployment Guide

## Deployment environments

QuantiFi MCP has two separate Cloud Run paths:

| Environment | Service | Access model | Purpose |
|---|---|---|---|
| Private staging | quanti-fi-mcp-staging | Cloud Run IAM required | Operator testing with Google identity tokens |
| Public plugin | quanti-fi-mcp-public | Anonymous through HTTPS load balancer only | Public ChatGPT/Codex MCP endpoint |

Do not convert the private staging service into the public service. The public path is separately provisioned and applies edge controls before requests reach the MCP process.

## Local HTTP server and Docker

The local application default is stdio. Select HTTP explicitly for endpoint or container testing:

~~~powershell
npm ci
npm run check
npm run build
$env:MCP_TRANSPORT = "http"
$env:HOST = "127.0.0.1"
npm start
~~~

The local HTTP MCP endpoint is http://127.0.0.1:8080/mcp. Check the probes at /healthz and /readyz. For desktop clients on the same machine, prefer the default stdio transport; see [ChatGPT Desktop local setup](CHATGPT_DESKTOP.md).

Build and smoke-test the container:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:local .
docker run --rm -d --name quanti-fi-mcp-local -p 8080:8080 -e HOST=0.0.0.0 -e MCP_ALLOWED_HOSTS=127.0.0.1:8080 quanti-fi-mcp:local
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
$env:MCP_SMOKE_URL = "http://127.0.0.1:8080"
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_URL
docker stop quanti-fi-mcp-local
~~~

## Private Cloud Run staging

The existing workflow remains unchanged and IAM-authenticated.

Prerequisites:
- Google Cloud project with billing enabled.
- Cloud Run and Artifact Registry APIs enabled.
- Docker, gcloud, and Node.js installed.
- Permissions to push Artifact Registry images and deploy/update Cloud Run services.
- Clean committed Git working tree.

From Windows PowerShell:

~~~powershell
gcloud auth login
gcloud config set project <project-id>
.\scripts\deploy-cloud-run.ps1 -ProjectId <project-id> -Region <region>
~~~

The script deploys with unauthenticated access disabled, obtains a Google identity token, and runs the protocol/calculation smoke test. It does not create a public endpoint.

## Public Cloud Run deployment

The public deployment uses a dedicated service, global external HTTPS Application Load Balancer, Google-managed TLS certificate, Cloud Armor, and a serverless NEG.

### Security topology

~~~text
Public MCP client
      |
      v
Global HTTPS Application Load Balancer
      |
      +-- Google-managed TLS
      +-- Cloud Armor per-source-IP throttle
      +-- overwrites X-QuantiFi-Client-IP with the observed client IP
      |
      v
Serverless NEG
      |
      v
Cloud Run: quanti-fi-mcp-public
      |
      +-- ingress: internal-and-cloud-load-balancing
      +-- unauthenticated invocation allowed for load-balancer traffic
      +-- direct public run.app ingress blocked by Cloud Run ingress policy
      +-- exact Host/Origin validation
      +-- strict request-body and execution limits
      +-- validated trusted-header per-process secondary limiter
~~~

The Cloud Armor policy is the shared edge limit across Cloud Run instances. The Node application limiter is a second per-process control keyed by the dedicated header. The service trusts that header only because the public Cloud Run deployment restricts ingress to the load balancer and the load balancer overwrites the header. Do not configure MCP_CLIENT_IP_HEADER on a directly reachable service, and do not use arbitrary X-Forwarded-For values.

The current defaults in the public blueprint are 1,200 requests per source IP per 60 seconds at Cloud Armor and 1,200 requests per trusted client IP per 60 seconds per Node process. Tune these limits using real traffic and Cloud Armor telemetry. Shared NATs and client-provider egress pools can aggregate multiple users under one IP; do not lower the edge limit without observing legitimate client traffic.

### Prerequisites

- A Google Cloud project with billing enabled.
- Cloud Run and Compute Engine APIs enabled (Terraform also enables them).
- Docker, gcloud, Terraform 1.6+, and Node.js installed.
- Permission to create Artifact Registry images, deploy Cloud Run, create a dedicated runtime service account, create global load-balancing resources, create Cloud Armor policies, enable APIs, and act as the runtime service account.
- A custom domain you control, for example a dedicated MCP subdomain.
- Access to change the domain's DNS A record.
- A public product page, support page, privacy policy, and terms of service that accurately describe this service.
- A reviewer-accessible demo recording before plugin submission.

Choose the real domain before deployment. Do not use the Cloud Run staging hostname as the public plugin URL.

### Step 1 — Deploy the dedicated public Cloud Run service

From the repository root, run:

~~~powershell
gcloud auth login
gcloud config set project <project-id>
.\scripts\deploy-cloud-run-public.ps1 -ProjectId <project-id> -Region <region> -Domain <mcp-domain> -NodeImage "node:24-alpine@sha256:<verified-digest>"
~~~

Optionally set browser origins explicitly:

~~~powershell
.\scripts\deploy-cloud-run-public.ps1 -ProjectId <project-id> -Region <region> -Domain <mcp-domain> -AllowedOrigins "https://<approved-origin>" -NodeImage "node:24-alpine@sha256:<verified-digest>"
~~~

The script:
1. Requires a clean committed checkout, active gcloud account, and a digest-pinned Node base image.
2. Enables the Artifact Registry and IAM APIs, then builds and pushes a commit-tagged container image.
3. Creates or reuses a dedicated runtime service account and assigns no application API roles to it.
4. Deploys a separate service named quanti-fi-mcp-public using that runtime identity.
5. Sets Cloud Run ingress to internal-and-cloud-load-balancing.
6. Grants unauthenticated invocation so the external load balancer can reach the service.
7. Configures MCP_CLIENT_IP_HEADER=x-quanti-fi-client-ip and the exact public Host allowlist.
8. Does not change or remove IAM from the private staging service.

The public service is not reachable as a public MCP endpoint until the load balancer and DNS are ready. The script intentionally does not claim to run a public smoke test before the load balancer exists.

### Step 2 — Configure and apply the public load balancer

~~~powershell
cd deploy/public-cloud-run
Copy-Item terraform.tfvars.example terraform.tfvars
~~~

Edit terraform.tfvars:
- project_id: your Google Cloud project ID.
- region: the same region used by the public Cloud Run service.
- domain: the exact public MCP hostname.
- service_name: quanti-fi-mcp-public.

Set browser origins separately with the `-AllowedOrigins` parameter when running the deployment script. Include only exact origins verified to be sent by supported browser clients; leave it empty when clients do not send Origin.

Then:

~~~powershell
terraform init
terraform validate
terraform plan
terraform apply
~~~

Terraform creates:
- a global IPv4 address;
- a Google-managed certificate for the domain;
- a serverless NEG for the existing public Cloud Run service;
- a Cloud Armor policy with a per-IP throttle;
- a backend service with the Cloud Armor policy and overwritten X-QuantiFi-Client-IP header;
- an HTTPS load balancer and HTTP-to-HTTPS redirect.

The output mcp_url is the endpoint to use after DNS and the certificate are ready. The output load_balancer_ip is the address for the DNS A record.

### Step 3 — Set DNS and wait for TLS readiness

Create or update the DNS A record for the chosen domain to the Terraform output load_balancer_ip. Do not create a conflicting record.

The Google-managed certificate remains pending until public DNS points at the load balancer and certificate provisioning succeeds. Check the certificate status in Google Cloud before publishing the URL.

The Cloud Run service uses the incoming Host header preserved by the load balancer. Its MCP_ALLOWED_HOSTS value must match the configured domain.

### Step 4 — Verify the public endpoint

After DNS resolution and certificate status are ready:

~~~powershell
Invoke-RestMethod https://<mcp-domain>/healthz
Invoke-RestMethod https://<mcp-domain>/readyz
$env:MCP_SMOKE_URL = "https://<mcp-domain>"
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_URL
~~~

The smoke test checks MCP initialization, tool discovery, server information, and a BF.RATIO calculation. It does not replace review cases or security testing.

Verify separately that:
- an HTTPS request to /mcp completes MCP initialization;
- all five expected tools are discovered;
- BF.RATIO succeeds with decimal-string inputs;
- the response continues to disclose pending upstream formula validation;
- a repeated burst from one source IP is throttled by Cloud Armor;
- a missing/invalid trusted IP header is rejected by the application;
- the public run.app URL is blocked by the configured Cloud Run ingress;
- no secret, request body, financial input, or result appears in application logs.

Retain evidence and the active container image digest for the release record.

### Resource profile

| Setting | Public baseline |
|---|---:|
| CPU | 1 vCPU |
| Memory | 1 GiB |
| Request concurrency | 4 |
| Minimum instances | 0 |
| Maximum instances | 5 |
| Request timeout | 60 seconds |
| Cloud Armor rate limit | 1,200 per source IP per 60 seconds |
| App rate limit | 1,200 per trusted source IP per process per 60 seconds |
| Authentication | Anonymous through the HTTPS load balancer |
| Cloud Run ingress | Internal and Cloud Load Balancing |

The worker's 64 MiB V8 old-space setting is not a total process-memory limit. The Cloud Run memory limit is the outer boundary for the main process, child processes, native allocations, and runtime overhead.

### Monitoring and cost

Enable and review Cloud Armor and load-balancer logs, Cloud Run request/instance metrics, container CPU and memory, 4xx/5xx rates, latency, and restarts. Configure alerts for sustained 429/5xx responses, latency, memory pressure, unexpected instance growth, and cost anomalies.

Global load balancing, managed certificates, Cloud Armor, Cloud Run, Artifact Registry, and logging can incur Google Cloud charges. Free plugin usage does not mean that hosting is cost-free. Review current regional pricing and configure budget alerts before opening access broadly.

### Rollback

For the public service, shift or remove load-balancer traffic first, then roll Cloud Run back to a known-good image. Keep the Cloud Armor policy attached while traffic remains public. Do not restore open Cloud Run ingress as a rollback shortcut.

## Runtime configuration

- Set HOST=0.0.0.0.
- Let Cloud Run supply PORT.
- Set MCP_ALLOWED_HOSTS to the exact public hostname.
- Set MCP_ALLOWED_ORIGINS only to origins required by supported browser clients.
- Set MCP_ENDPOINT_PATH=/mcp.
- Set MCP_CLIENT_IP_HEADER=x-quanti-fi-client-ip only for the public load-balancer topology.
- Keep request size, timeout, rate, concurrency, CPU, and memory budgets bounded.
- Use LOG_LEVEL=info or higher in production.
- Never put secrets, identity tokens, or API credentials into the container environment for the anonymous plugin.

The Node middleware checks Host and Origin hostnames. The MCP transport performs an additional exact check, including ports and Origin schemes. Requests without an Origin header are permitted for non-browser clients.

## Health checks and shutdown

- /healthz returns a minimal liveness response while the process can respond.
- /readyz returns 200 after the listener starts and 503 when shutdown begins.
- Both fixed probe paths bypass Host/Origin checks for platform health probes.
- All MCP and ordinary application routes remain protected by Host/Origin checks.
- On SIGTERM or SIGINT, the service withdraws readiness, stops accepting new connections, closes idle connections, drains active requests, and force-closes remaining connections after a bounded interval.

Do not turn probe paths into dependency-status or diagnostic APIs.
