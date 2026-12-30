# Security Policy

## Reporting a vulnerability

Please do not publish exploit details, proof-of-concept payloads, credentials, private financial data, or sensitive logs in a public issue.

Use GitHub's private vulnerability reporting for this repository when it is available. If private reporting is unavailable, contact the maintainer through the verified contact channel listed on the [repository owner's GitHub profile](https://github.com/jedlsf). Share only the minimum information needed to reproduce and understand the issue.

The maintainer will coordinate investigation, remediation, and disclosure timing. Do not test production services or third-party systems without explicit authorization.

## Supported scope

Security reports are welcome for:

- MCP HTTP and stdio transports.
- Tool input validation and formula routing.
- Formula registry integrity and descriptor/registration checks.
- Request size, rate, concurrency, calculation-time, and output limits.
- Decimal, money, date, unit, quantity, and BigInt serialization.
- Child-process isolation and worker IPC.
- Error and log redaction.
- Dependency, container, and deployment configuration.

## Security design

QuantiFi MCP treats all client-supplied inputs as untrusted. It uses strict input schemas, explicit formula registrations, bounded serialization, per-process rate limiting, and child-process isolation for calculations.

Formula metadata does not create executable handlers. Calculation requests use exact formula IDs and statically imported QuantiFi SDK methods; caller-supplied imports, method names, expressions, or commands are never executed.

Each calculation runs in a fresh child process. The parent enforces a hard deadline and output limit, validates the worker response, and maps worker failures to stable public error codes. Worker output is suppressed and its environment is allowlisted.

The service is stateless by default and has no database or calculation-history feature. Operational logs exclude request bodies, formula inputs and results, credentials, headers, remote addresses, and stack traces.

## Deployment limits

The checked-in Cloud Run staging workflow remains private and requires IAM authentication. The separate public deployment blueprint uses an external HTTPS load balancer, Cloud Armor IP throttling, Cloud Run ingress restricted to load-balancer traffic, and a load-balancer-overwritten client-IP header. The Cloud Run service grants unauthenticated invocation only behind that ingress boundary; do not expose its default run.app route or deploy it with open ingress. The application trusts the configured client-IP header only in this deployment topology. It never parses arbitrary X-Forwarded-For values. The public deployment script assigns a dedicated runtime service account and grants it no application API roles. Keep the Cloud Armor policy enabled and monitor its rate-limit decisions.

The in-memory rate limiter applies to one Node process; it is not a global limit across hosted instances. The 64 MiB worker setting limits V8 old-space only and is not a total process-memory or operating-system quota. Hosted deployments must enforce their own CPU and memory limits.

## Data handling

The service does not require user accounts, access personal financial accounts, or persist formula search requests, calculation inputs, calculation results, or calculation history by default. Public hosting still processes network connection metadata such as client IP addresses at the load-balancing/security layer, and the hosting platform may retain infrastructure logs according to its configured policies. The public privacy policy must describe those operations, retention, and any support contact. Do not claim that no data is processed or collected at the infrastructure layer.

## Safe testing

Use synthetic values and systems you own or are authorized to test. Never include live account credentials or private financial records in a test fixture, issue, pull request, or log.
