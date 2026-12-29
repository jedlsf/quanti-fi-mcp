# Contributing

## Setup

Use a Node.js release accepted by the QuantiFi package engines field.

    npm install
    npm run check

## Tests

Vitest is the required runner. For behavior changes, add a focused test, verify the failure, implement the smallest change, rerun the focused test, then run npm run check. Unit tests must be deterministic and must not make network calls.

## Code conventions

- TypeScript ESM and strict typing.
- No inferred any; use unknown at external boundaries.
- Preserve exactOptionalPropertyTypes and noUncheckedIndexedAccess.
- Small modules with one responsibility.
- Public QuantiFi exports only; no internal paths.
- No duplicated formula implementations or local formula catalogue.
- Decimal strings for financial scalars; MajikMoney for currency amounts.
- Explicit errors and redacted diagnostics.

## Pull requests

Use the repository PR template. Keep one PR focused on one milestone. Include fresh test evidence, document public contract changes, and state known limitations.

## Security

Do not publish exploit payloads, credentials or personal financial data in a public issue. See SECURITY.md.
