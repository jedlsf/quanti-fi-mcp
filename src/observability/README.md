# Observability Layer

Owns structured operational logs, request correlation, health state and aggregate counters. Log request ID, tool, duration, outcome and stable error code only. Never log calculation inputs/outputs, authorization headers, cookies, secrets or stack traces.
