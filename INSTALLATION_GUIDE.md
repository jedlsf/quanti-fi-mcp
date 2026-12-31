# Installation and Developer Guide

QuantiFi MCP is a local-first Model Context Protocol server. **STDIO is the default and recommended transport for desktop MCP clients.** The client starts the server as a local process, so you do not need a public endpoint or hosted infrastructure.

Streamable HTTP remains available for developers who own and operate a custom endpoint. See [Remote HTTP deployment](docs/REMOTE_HTTP.md).

## 1. Requirements

- Node.js \`^22.12.0 || ^24.0.0 || >=26.0.0\`
- npm (included with Node.js)
- Git
- An MCP-compatible desktop client for stdio, or an MCP client supporting Streamable HTTP

## 2. Clone, install, and build

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
npm run build
~~~

The checks regenerate the static QuantiFi operation allowlist from the installed SDK catalogue before typechecking, testing, and building.

The built server entry point is \`dist/main.js\`.

## 3. Run locally with stdio (default)

The local stdio process is normally launched by your MCP client. Configure it with:

- **Command:** \`node\`
- **Arguments:** \`dist/main.js\`
- **Working directory:** the cloned \`quanti-fi-mcp\` repository
- **Environment:** \`MCP_TRANSPORT=stdio\` (optional; it is already the default)

Example configuration:

~~~json
{
  "mcpServers": {
    "quanti-fi": {
      "command": "node",
      "args": ["C:/path/to/quanti-fi-mcp/dist/main.js"],
      "cwd": "C:/path/to/quanti-fi-mcp",
      "env": {
        "MCP_TRANSPORT": "stdio"
      }
    }
  }
}
~~~

The exact settings-file format varies between MCP clients. Keep standard output reserved for MCP protocol messages; send diagnostics to standard error only.

For ChatGPT Desktop, follow [Connect QuantiFi to ChatGPT Desktop locally](docs/CHATGPT_DESKTOP.md).

## 4. Run over HTTP (optional)

To run an HTTP listener on your own computer:

~~~powershell
$env:MCP_TRANSPORT = "http"
$env:HOST = "127.0.0.1"
$env:PORT = "8080"
npm start
~~~

The local MCP endpoint is:

~~~text
http://127.0.0.1:8080/mcp
~~~

In a second PowerShell window:

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod http://127.0.0.1:8080/readyz
~~~

See [Remote HTTP deployment](docs/REMOTE_HTTP.md) before exposing an endpoint beyond loopback. The MCP HTTP transport does not provide user authentication by itself.

## 5. Try with MCP Inspector

For stdio:

~~~powershell
npm run build
npx @modelcontextprotocol/inspector node dist/main.js
~~~

For Streamable HTTP, start the service with \`MCP_TRANSPORT=http\` and connect Inspector to:

~~~text
http://127.0.0.1:8080/mcp
~~~

## 6. Discover and calculate

Start with \`quanti_fi_get_info\`, then \`quanti_fi_list_domains\` or \`quanti_fi_search_formulas\`. Call \`quanti_fi_describe_formula\` before calculating so you have the exact parameter names, operation IDs, conventions, and wire formats.

Example: calculate a ratio:

~~~json
{
  "formulaId": "BF.RATIO",
  "inputs": {
    "numerator": "12",
    "denominator": "4"
  }
}
~~~

The values use decimal strings to preserve SDK precision. The response includes the formula and operation identity, validation status, and result. Pending validation is clearly disclosed.

For a formula descriptor with multiple operations, include its exact \`operationId\` from the descriptor:

~~~json
{
  "formulaId": "FORMULA.FAMILY.ID",
  "operationId": "EXACT.OPERATION.ID",
  "inputs": {
    "value": "1"
  }
}
~~~

The IDs and parameter names above are illustrative except for the ratio example. Always use the installed catalogue's returned descriptor as the authoritative contract.

See [Formula execution and SDK coverage](docs/FORMULA_EXECUTION.md) for generated operation eligibility and wire formats, and [API Reference](API_REFERENCE.md) for request/response details.

## 7. Configure a remote custom endpoint

Developers may operate their own Streamable HTTP service on a cloud provider, VM, or private network. The Dockerfile and Cloud Run manifest explicitly select HTTP. Before exposing an endpoint to the public internet, add TLS, authentication/authorization at a trusted gateway, restricted ingress, and shared edge rate limits. Host/Origin checks are not authentication.

See [Remote HTTP deployment](docs/REMOTE_HTTP.md) and [Deployment Guide](docs/DEPLOYMENT.md).
