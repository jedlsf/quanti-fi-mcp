# ADR 0001: MCP SDK v2 and Streamable HTTP

- Status: Accepted
- Date: 2026-12-30

## Context

QuantiFi MCP is a public remote server. The official MCP TypeScript SDK now uses a v2 package layout: @modelcontextprotocol/server for server functionality and @modelcontextprotocol/node for Node.js HTTP integration. Streamable HTTP is the selected remote transport. The consolidated @modelcontextprotocol/sdk v1 line is a maintenance line and is not the chosen baseline.

## Decision

Use the official MCP TypeScript SDK v2 packages, Streamable HTTP remotely, and optional stdio for local development. Use the current Zod 4-compatible schema support. Verify exact SDK APIs in the implementation PR rather than copying v1 examples.

## Consequences

Keep services independent of HTTP types. Use v2 documentation and imports. Review spec and SDK changes during upgrades.

## References

- https://github.com/modelcontextprotocol/typescript-sdk
- https://ts.sdk.modelcontextprotocol.io/v2/
- https://www.npmjs.com/package/@modelcontextprotocol/server
- https://www.npmjs.com/package/@modelcontextprotocol/node
