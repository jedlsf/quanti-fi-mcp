# Security Layer

Owns bounded request parsing and in-memory abuse controls.

- Request bodies are size-checked before JSON parsing, including chunked bodies.
- The HTTP transport applies exact Host header and Origin allowlists. Host entries include the port when present; Origins include scheme and optional port.
- Requests without an Origin header are permitted.
- Fixed-window rate limiting uses the direct socket peer, never an untrusted forwarded header.
- The rate-limiter identity map has a hard capacity and fails closed when full.
- Node HTTP request and header timeouts are configured.

Formula-specific numerical limits belong to QuantiFi and future typed execution adapters.
