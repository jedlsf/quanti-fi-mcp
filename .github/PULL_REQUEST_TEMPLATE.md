## Summary

Describe the change and the problem it addresses.

## Related milestone

- [ ] Phase 0 — architecture and scaffold
- [ ] Phase 1 — upstream catalogue (QuantiFi 0.2.0)
- [ ] Phase 2 — MCP server and transports
- [ ] Phase 3 — catalogue adapter and discovery
- [ ] Phase 4 — typed precision-safe adapters and executor registry
- [ ] Phase 5 — calculation tool and direct-SDK parity
- [ ] Phase 6 — expanded security hardening
- [ ] Phase 7 — protocol-level end-to-end tests and docs
- [ ] Phase 8 — deployment
- [ ] Phase 9 — public connection and release

## Scope

### Included
-

### Explicitly excluded
-

## Architecture and compatibility

- [ ] Respects dependency direction.
- [ ] Uses public QuantiFi exports only.
- [ ] Does not duplicate formulas or formula metadata.
- [ ] Preserves Decimal, MajikMoney and BigInt values where calculation adapters exist.
- [ ] Fails closed for unsupported catalogue schema versions and non-implemented descriptors.
- [ ] Does not claim catalogue metadata is executable.
- [ ] Updates relevant ADR, API or architecture documentation.

## Security and privacy

- [ ] Validates untrusted input.
- [ ] Applies or preserves resource limits.
- [ ] Does not log raw financial inputs or outputs.
- [ ] Does not expose stack traces or secrets.
- [ ] Does not add persistence or side effects without approval.

## Tests

- [ ] Added or updated Vitest unit tests.
- [ ] Added integration or contract tests where applicable.
- [ ] Added security/adversarial tests where applicable.
- [ ] Ran `npm run typecheck`.
- [ ] Ran `npm test`.
- [ ] Ran `npm run build`.
- [ ] Ran `npm run check`.

Paste fresh command output or link to CI evidence:

    [commands and results]

## Documentation

- [ ] README updated where user-facing behavior changes.
- [ ] API_REFERENCE updated for public contract changes.
- [ ] AGENTS, MASTERPLAN or ROADMAP updated where relevant.
- [ ] Folder ownership and scaffold documentation remain accurate.

## Reviewer notes

Document trade-offs, limitations and upstream QuantiFi dependencies.
