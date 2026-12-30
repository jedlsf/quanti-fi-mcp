# Transport Layer

Owns MCP transport lifecycle and protocol delivery.

- http.ts exposes stateless Streamable HTTP, exact Host/Origin guards, bounded request-body parsing, /healthz and /readyz, safe HTTP completion logs, and per-peer rate limiting.
- stdio.ts connects the MCP server to the official SDK stdio transport for local clients.
- main.ts selects the configured transport and handles process shutdown.

The HTTP health endpoint returns a minimal liveness status. The readiness endpoint reports ready only while the listener is accepting traffic and switches to not-ready during shutdown. Both are reachable without Host/Origin checks for platform probes; all MCP routes keep the guards.

Stateless HTTP creates a new MCP server/transport pair per request, but the server-lifetime catalogue and calculation services are shared. Process-wide calculation admission limits therefore do not reset between requests.

Transport modules do not import QuantiFi directly or contain catalogue business logic.
