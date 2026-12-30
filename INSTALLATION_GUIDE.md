# Installation and Developer Guide

This guide shows how to install QuantiFi MCP, connect an MCP client, and use the tools. You do not need to know the internal architecture to follow it.

QuantiFi MCP is a server that makes a small set of QuantiFi formula tools available to an MCP-compatible application. The application connects to the server; it does not install the formulas into itself.

## 1. What you need

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`
- npm (included with Node.js)
- Git
- An MCP-compatible client for the connection method you choose

For the Docker option, install Docker Desktop or another Docker-compatible runtime.

## 2. Download and build the server

Open PowerShell and run:

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
npm run build
~~~

What these commands do:

- `git clone` downloads the source code.
- `npm ci` installs the exact dependency versions recorded in the lockfile.
- `npm run check` checks TypeScript, runs the tests, and builds the project.
- `npm run build` creates the runnable JavaScript files in `dist/`.

Start the HTTP server:

~~~powershell
npm start
~~~

The local MCP endpoint is:

~~~text
http://127.0.0.1:8080/mcp
~~~

Keep that terminal open while your client is connected.

## 3. Check that the server is running

Open a second PowerShell window and run:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
~~~

The liveness endpoint should return a small response with `status: "ok"`. The readiness endpoint returns `status: "ready"` after the server starts accepting requests.

These endpoints only check whether the process is responding and ready. They do not report the status of every dependency or formula.

## 4. Connect an MCP client

There are two common ways to connect. Use **stdio** when the client starts the server on your computer. Use **Streamable HTTP** when the server is already running at an HTTP address.

### Option A — Connect through stdio

Stdio lets the MCP client start the server as a local process. It is usually the simplest choice for a desktop client.

Create or update the MCP configuration file used by your client. The exact file location depends on the client. Add this server entry and replace the example path with the full path to your own `dist/main.js` file:

~~~json
{
  "mcpServers": {
    "quanti-fi": {
      "command": "node",
      "args": ["C:\\path\\to\\quanti-fi-mcp\\dist\\main.js"],
      "env": {
        "MCP_TRANSPORT": "stdio"
      }
    }
  }
}
~~~

For example, if you cloned the repository to `D:\\projects\\quanti-fi-mcp`, the argument would be:

~~~json
"D:\\projects\\quanti-fi-mcp\\dist\\main.js"
~~~

Save the configuration and restart or reload your MCP client. The client should start the server when it needs the connection.

Do not add logging to standard output in stdio mode. Standard output is used for MCP messages; diagnostic messages must go to standard error.

### Option B — Connect through Streamable HTTP

First, start the server in a terminal:

~~~powershell
npm start
~~~

Then configure your MCP client to connect to:

~~~text
http://127.0.0.1:8080/mcp
~~~

For a portable MCP server configuration, the connection entry looks like this:

~~~json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "quanti-fi": {
      "type": "streamable-http",
      "url": "http://127.0.0.1:8080/mcp"
    }
  }
}
~~~

Some MCP clients use a different settings-file format. Keep the same endpoint URL and select its Streamable HTTP connection type in that client.

### Option C — Try it with MCP Inspector

MCP Inspector provides a simple interface for viewing tools and trying requests.

For local stdio:

~~~powershell
npm run build
npx @modelcontextprotocol/inspector node dist/main.js
~~~

For HTTP, start the server in one terminal:

~~~powershell
npm start
~~~

Then start Inspector in another terminal:

~~~powershell
npx @modelcontextprotocol/inspector
~~~

Choose Streamable HTTP and enter:

~~~text
http://127.0.0.1:8080/mcp
~~~

You should see the five tools described in the API Reference.

## 5. Use the tools

A typical workflow is:

1. Ask for the server information.
2. List domains or search for a formula.
3. Read the exact formula description.
4. Provide all required input values and their units or assumptions.
5. Run the calculation only when the formula is in the supported execution list.

### Example: calculate a ratio

The request to the `quanti_fi_calculate` tool is:

~~~json
{
  "formulaId": "BF.RATIO",
  "inputs": {
    "numerator": "3",
    "denominator": "2"
  }
}
~~~

The values are strings on purpose. Do not change them to JSON numbers.

### Example: calculate percentage change

~~~json
{
  "formulaId": "BF.PERCENTAGE_CHANGE",
  "inputs": {
    "previous": "80",
    "current": "100"
  }
}
~~~

The tool response includes the formula ID, formula name, upstream validation status, and normalized result. When the upstream status is pending, the response includes a notice explaining that independent validation remains pending.

### Formulas you can run

| Formula ID | Required input names |
|---|---|
| `BF.CAGR` | `beginningValue`, `endingValue`, `periods` |
| `BF.PERCENTAGE_CHANGE` | `previous`, `current` |
| `BF.RATIO` | `numerator`, `denominator` |
| `BF.DISCOUNT_FACTOR` | `ratePerPeriod`, `periods` |

Other implemented formulas may appear in search results but are not necessarily enabled for calculation. Discovery does not grant execution permission.

## 6. Build a TypeScript MCP client

The official MCP TypeScript client is a separate package. In your own TypeScript project, install it:

~~~powershell
npm install @modelcontextprotocol/client
~~~

Create a file such as `src/quanti-fi-client.ts`:

~~~typescript
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

const client = new Client({
  name: "my-quanti-fi-app",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:8080/mcp"),
);

try {
  // connect() performs the MCP initialize handshake.
  await client.connect(transport);

  // Discover the tools exposed by this server.
  const { tools } = await client.listTools();
  console.log("Available tools:", tools.map((tool) => tool.name));

  // Read server information.
  const info = await client.callTool({
    name: "quanti_fi_get_info",
    arguments: {},
  });
  console.log("Server information:", info.structuredContent ?? info.content);

  // Run a supported ratio calculation.
  const ratio = await client.callTool({
    name: "quanti_fi_calculate",
    arguments: {
      formulaId: "BF.RATIO",
      inputs: {
        numerator: "3",
        denominator: "2",
      },
    },
  });
  console.log("Calculation:", ratio.structuredContent ?? ratio.content);
} finally {
  // Close the connection even when a request fails.
  await client.close();
}
~~~

This example expects the local HTTP server to be running. For a local process connection, use the SDK's `StdioClientTransport` from `@modelcontextprotocol/client/stdio` instead. See the [official TypeScript SDK connection guide](https://ts.sdk.modelcontextprotocol.io/v2/clients/connect).

## 7. Configure the server

The main environment settings are:

| Variable | Default | What it controls |
|---|---:|---|
| `HOST` | `127.0.0.1` | Address the HTTP server listens on. |
| `PORT` | `8080` | HTTP port. Cloud Run supplies this value when deployed there. |
| `MCP_TRANSPORT` | `http` | Selects `http` or `stdio`. |
| `MCP_ENDPOINT_PATH` | `/mcp` | HTTP path used by MCP clients. |
| `MCP_ALLOWED_HOSTS` | Localhost values for the selected port | Comma-separated exact Host header values. |
| `MCP_ALLOWED_ORIGINS` | Local HTTP origins for the selected port | Comma-separated exact browser origins. |
| `MAX_REQUEST_BYTES` | `65536` | Maximum HTTP request-body size. |
| `REQUEST_TIMEOUT_MS` | `30000` | Node HTTP request timeout. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit time window. |
| `RATE_LIMIT_MAX_REQUESTS` | `120` | Requests allowed in a window for one rate-limit identity. |\n| `MCP_CLIENT_IP_HEADER` | Empty | Optional trusted proxy header for one client IP. Never set this for a directly reachable service or to an arbitrary X-Forwarded-For header. |
| `LOG_LEVEL` | `info` | Minimum severity for structured request logs. |

The HTTP Host and Origin checks are deliberate security controls. When hosting the server, set the allowlists to the exact values expected from the connecting client. Requests without an Origin header are permitted for non-browser clients.

The rate limiter is in memory and applies per Node process. It is not a shared limit across multiple Cloud Run instances. The default identity is the direct socket peer. The optional MCP_CLIENT_IP_HEADER is used only when a trusted front door overwrites that header and blocks all direct paths to the service. The public Cloud Run blueprint pairs it with a Cloud Armor IP-based edge limit.

Calculation-specific limits are fixed in reviewed server code rather than supplied by the client:

| Limit | Value |
|---|---:|
| Normalized calculation input | 16,384 bytes |
| Concurrent calculations per Node process | 4 |
| Parent-enforced calculation deadline | 2,500 ms |
| Aggregate serialized output | 131,072 bytes |
| Worker V8 old-space | 64 MiB |

The 64 MiB value is a V8 old-space limit, not a total process-memory limit. Use container or operating-system limits as an additional boundary.

## 8. Run in Docker

Build the container:

~~~powershell
docker build --platform linux/amd64 --build-arg NODE_IMAGE=node:24-alpine -t quanti-fi-mcp:local .
~~~

Start it:

~~~powershell
docker run --rm -p 8080:8080 -e HOST=0.0.0.0 -e MCP_ALLOWED_HOSTS=127.0.0.1:8080 quanti-fi-mcp:local
~~~

In another terminal, check the endpoints and run the MCP smoke test:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
$env:MCP_SMOKE_URL = "http://127.0.0.1:8080"
node scripts/mcp-smoke-test.mjs
Remove-Item Env:MCP_SMOKE_URL
~~~

The smoke test calls the discovery tools and runs the registered ratio calculation. It does not create a hosted service.

For Cloud Run, see the [Deployment Guide](docs/DEPLOYMENT.md).

## 9. Troubleshooting

**The client cannot see any tools.** Confirm that the server is running, the client points to the exact `/mcp` URL or compiled stdio entrypoint, and the client has reloaded its configuration.

**The HTTP server returns 403.** Check the Host and Origin allowlists. Use the exact Host header value, including the port when present, and the exact Origin including its scheme and port.

**The calculation tool rejects my input.** Use the exact formula ID and required field names. Send scalar values as decimal strings, not JSON numbers. Do not add fields not listed in the formula schema.

**The formula can be found but cannot be calculated.** Search and description are based on upstream catalogue metadata. Calculation is restricted to four formulas that have explicit static registrations.

**The server process starts but a calculation fails.** Check the returned stable error code. Internal SDK exceptions and stack traces are intentionally not sent to clients.

## 10. Public hosted access

The private staging workflow remains IAM-authenticated. Do not remove its IAM protection or reuse its service as the public endpoint.

For an anonymous public deployment, use the separate Terraform module in deploy/public-cloud-run. It creates a dedicated Cloud Run service that:
- allows unauthenticated invocation only through the external HTTPS load balancer;
- uses Cloud Run ingress restricted to internal and Cloud Load Balancing traffic, so the public run.app route cannot bypass the edge policy;
- applies a Cloud Armor per-source-IP throttle shared across instances;
- injects X-QuantiFi-Client-IP at the load balancer, replacing any client-supplied value;
- uses that exact header for the server's per-process secondary limiter.

Follow docs/DEPLOYMENT.md for image publishing, DNS, TLS certificate readiness, Terraform, and public smoke testing. A live public MCP URL is not included in this source repository.

For a ChatGPT/Codex public plugin package, set QUANTIFI_MCP_URL, QUANTIFI_WEBSITE_URL, QUANTIFI_SUPPORT_URL, QUANTIFI_PRIVACY_URL, QUANTIFI_TERMS_URL, and OPENAI_PLUGIN_DEMO_URL, then run:

~~~powershell
.\scripts\package-openai-plugin.ps1
~~~

The script requires real HTTPS URLs and emits the portable plugin.json/mcp.json package under dist. Do not upload until the five positive and three negative review cases have actually been run, the demo is publicly accessible, and the publisher has completed the required identity verification.
