# Observability Layer

Owns safe structured HTTP request logs and, as future needs are reviewed, aggregate health/operational telemetry.

The current HTTP logger writes one JSON record when an ordinary request finishes. Allowlisted fields are severity, fixed message/service names, generated request ID, method, route class, status code, and duration. Health/readiness probes are excluded.

Never log request URLs or query strings, caller-supplied request IDs, remote IP addresses, Host/Origin values, headers, cookies, authorization credentials, request or response bodies, formula IDs, calculation inputs/results, exception messages, causes, or stack traces.

Cloud Run's built-in metrics should be used for request count/latency, CPU, memory, and instance count. Add new custom metrics only through a reviewed design that preserves the no-sensitive-payload invariant.
