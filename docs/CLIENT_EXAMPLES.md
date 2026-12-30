# MCP Client Examples

These examples use the implemented server contracts: four read-only discovery tools, one curated calculation tool, sessionless Streamable HTTP, and local stdio.

## Build and run the HTTP server

~~~powershell
npm install
npm run check
npm run build
npm start
~~~

The default local endpoint is http://127.0.0.1:8080/mcp. Verify the process endpoints:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
~~~

## MCP Inspector — local stdio

Build first, then start the Inspector with the compiled server process:

~~~powershell
npm run build
npx @modelcontextprotocol/inspector node dist/main.js
~~~

In Inspector, select the stdio transport if it is not selected automatically. The command launches the server as a child process and connects the Inspector directly to its stdio transport. Do not write logs to stdout in stdio mode; stdout is reserved for MCP protocol messages.

## MCP Inspector — Streamable HTTP

Start the HTTP server in one terminal:

~~~powershell
npm start
~~~

Start the Inspector in a second terminal:

~~~powershell
npx @modelcontextprotocol/inspector
~~~

Select Streamable HTTP and enter:

~~~text
http://127.0.0.1:8080/mcp
~~~

The local Host allowlist is derived from PORT. If you change the port or use a non-local hostname, set MCP_ALLOWED_HOSTS to the exact Host value. Add exact browser Origins to MCP_ALLOWED_ORIGINS when needed.

## TypeScript client — Streamable HTTP

The client SDK is a separate dependency; it is not required by the server package.

~~~powershell
npm install @modelcontextprotocol/client
~~~

Example client:

~~~typescript
import { Client } from "@modelcontextprotocol/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const client = new Client(
  { name: "quanti-fi-example-client", version: "1.0.0" },
  { capabilities: {} },
);

const transport = new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:8080/mcp"),
);

try {
  await client.connect(transport);

  const discovered = await client.listTools();
  console.log(discovered.tools.map((tool) => tool.name));

  const info = await client.callTool({
    name: "quanti_fi_get_info",
    arguments: {},
  });
  console.log(info.structuredContent);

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
  console.log(ratio.structuredContent);
} finally {
  await client.close();
}
~~~

Use the official MCP TypeScript SDK v2 client documentation for the current transport and authentication options. This example is for a local HTTP endpoint and does not add an authentication dependency to the server.

## Local stdio from Windows PowerShell

~~~powershell
$env:MCP_TRANSPORT = "stdio"
npm start
~~~

A desktop MCP host should launch the compiled executable directly with node dist/main.js and inherit only the environment variables it needs. Keep protocol output on stdout; any diagnostics for stdio mode belong on stderr.

## Private Cloud Run staging

The Phase 8 deployment keeps the Cloud Run service IAM-authenticated. Do not expose the URL to an unauthenticated client or grant allUsers access as a troubleshooting shortcut.

For a private service, obtain an identity token for the service URL and pass it to scripts/mcp-smoke-test.mjs using MCP_SMOKE_TOKEN. The deployment PowerShell script handles this after it has deployed the image and set the exact Host allowlist. A general MCP client must use its supported authorization mechanism or a trusted gateway; never paste long-lived service credentials into client configuration.

## Protocol behavior

The integration test and smoke test negotiate MCP protocol version 2025-06-18, call tools/list, and call tools/call. The HTTP implementation is stateless: each incoming POST gets a fresh MCP server and transport, so clients must not depend on server-side session state between independent requests.

The calculation tool accepts decimal strings and only the four operations listed in API_REFERENCE.md. Other implemented catalogue entries remain discovery-only until separately reviewed and registered.
