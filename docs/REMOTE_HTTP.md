# Developer-owned Streamable HTTP endpoints

QuantiFi MCP defaults to local stdio. Streamable HTTP is an optional transport for developers who need an HTTP endpoint, a remote MCP client, or a hosted deployment.

## 1. Run HTTP locally

PowerShell:

~~~powershell
$env:MCP_TRANSPORT = "http"
$env:HOST = "127.0.0.1"
$env:PORT = "8080"
npm start
~~~

The endpoint is:

~~~text
http://127.0.0.1:8080/mcp
~~~

Health and readiness checks:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
~~~

The server is intentionally bound to loopback for local development. Do not change the bind address unless the service is behind a trusted ingress layer or is otherwise protected.

## 2. Configure a custom endpoint

For a developer-owned remote service, configure the HTTP transport explicitly:

~~~dotenv
NODE_ENV=production
MCP_TRANSPORT=http
HOST=0.0.0.0
PORT=8080
MCP_ENDPOINT_PATH=/mcp
MCP_ALLOWED_HOSTS=mcp.example.com
MCP_ALLOWED_ORIGINS=https://chatgpt.com
MAX_REQUEST_BYTES=65536
REQUEST_TIMEOUT_MS=30000
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=120
LOG_LEVEL=info
~~~

Replace the example host/origin values with the actual public hostname and the legitimate client origins required by your deployment. The MCP URL for clients is:

~~~text
https://mcp.example.com/mcp
~~~

The application itself serves plain HTTP. Put it behind a TLS-terminating reverse proxy, load balancer, or API gateway. The proxy should forward traffic only to the private application listener and overwrite any trusted client-identity header configured for rate limiting.

## 3. Authentication and network security

**This MCP server does not implement user authentication or authorization in its HTTP transport.** Host and Origin validation protect against certain unwanted request contexts; they are not credentials. The fixed-window rate limiter is in-memory and per process; it is not a shared abuse-control system.

Before exposing an endpoint to the internet:

- Enforce authentication and authorization at a trusted gateway or reverse proxy, using a mechanism supported by the target MCP client.
- Require HTTPS at the public edge and keep the application listener private.
- Restrict ingress so clients cannot bypass the gateway and reach the application directly.
- Set exact \`MCP_ALLOWED_HOSTS\` values including ports when the Host header contains one.
- Set \`MCP_ALLOWED_ORIGINS\` to exact origins, including scheme and optional port.
- Configure \`MCP_CLIENT_IP_HEADER\` only when the trusted ingress overwrites that header and direct access is blocked. Never trust arbitrary \`X-Forwarded-For\`.
- Apply shared edge rate limits, concurrency limits, request-size limits, CPU/memory limits, alerting, and operational monitoring.
- Do not log credentials, formula inputs, financial values, or request bodies.

Example reverse-proxy topology:

~~~text
MCP client
   |
   | HTTPS + authentication
   v
Trusted API gateway / reverse proxy
   |
   | private HTTP, fixed allowed Host, trusted client-IP header
   v
QuantiFi MCP (HOST=127.0.0.1 or private container network)
~~~

The included Cloud Run deployment examples are optional starting points. Review their IAM, ingress, Cloud Armor, TLS, billing, and logging configuration for your own threat model; do not assume a public deployment blueprint supplies application-level user authentication.

## 4. MCP client connection

Configure your MCP client to use the deployed endpoint with Streamable HTTP. For a local test server, use \`http://127.0.0.1:8080/mcp\`; for a production deployment, use the HTTPS URL exposed by your gateway.

A basic local start command is:

~~~powershell
$env:MCP_TRANSPORT = "http"
npm start
~~~

Do not use HTTP just to connect a desktop client on the same machine: stdio is simpler, starts on demand, and avoids opening a network listener.

## 5. Docker and Cloud Run

The repository's Dockerfile and \`deploy/cloud-run/service.yaml\` explicitly set \`MCP_TRANSPORT=http\`. Container deployments therefore continue to use HTTP even though the application default is stdio. The Dockerfile binds to \`0.0.0.0\` as required for the container listener.

For a production deployment, provide deployment-specific allowlists and network controls. Never bake credentials into the image or commit secrets to the repository.
