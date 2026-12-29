# Deployment Architecture

## Target

A stateless container on Google Cloud Run is the target public MCP deployment. This is not yet deployed.

## Runtime

Use a supported Node.js release accepted by the QuantiFi package engines field. Pin the production container base image by digest. The remote endpoint uses Streamable HTTP at the configured path, default /mcp.

## Process lifecycle

One HTTP server per container instance. Health endpoints must not execute financial calculations. On SIGTERM, stop accepting work, drain active requests and exit within the hosting shutdown budget.

## Configuration

See .env.example and src/config/env.ts. Parse configuration once at startup and fail fast on invalid values. The initial read-only calculation service needs no user secret or database.

## Stateless scaling

Correctness must not depend on in-memory session state. Instance-local rate limiting is defense in depth only; production-wide quotas may require a gateway or shared managed limiter. Configure conservative concurrency, request bytes, deadlines, CPU, memory and instance scaling.

## Local development

Support HTTP mode for MCP Inspector and stdio mode for local MCP clients. The scaffold currently contains configuration only; transport implementation is a later phase.

## Release process

Run npm run check, build the immutable container, scan dependencies and layers, deploy a staging revision, verify MCP initialization and tools/list, execute representative calls, test failure/resource limits, inspect logs for data leakage, then promote the tested immutable revision.

## Rollback

Redeploy the last known-good container revision. Pin the QuantiFi package version so an upstream publish cannot silently change production calculations.
