# Phase 4 Verification Checklist

Phase 4 implementation is merged in PR #3. The original PR records that test, typecheck, and build commands were not run in the implementation environment. This checklist deliberately remains open until fresh local evidence is recorded.

## Environment

- [ ] Node.js version recorded (supported: ^22.12.0 || ^24.0.0 || >=26.0.0).
- [ ] npm version recorded.
- [ ] Clean working tree and installed lockfile dependencies confirmed.

## Required commands

Run from the repository root:

- [ ] npm run typecheck
- [ ] npm test
- [ ] npm run build
- [ ] npm run check

## Evidence record

| Command | Date/time | Exit code | Test summary / notes |
|---|---|---:|---|
| npm run typecheck | Pending | — | No fresh output supplied. |
| npm test | Pending | — | No fresh output supplied. |
| npm run build | Pending | — | No fresh output supplied. |
| npm run check | Pending | — | No fresh output supplied. |

## Phase 4 implementation checklist

- [x] QuantiFi Decimal adapter.
- [x] MajikMoney exact minor-unit adapter.
- [x] BigInt canonical string adapter.
- [x] DateOnly and ISO date-time adapters.
- [x] UnitDefinition and Quantity adapters.
- [x] Bounded recursive JSON serializer.
- [x] Empty-by-default typed executor registry foundation.
- [x] Unit tests for the adapters and registry are present.
- [ ] Full typecheck, test, and build evidence reviewed.

Do not mark this document complete from a merged PR alone. Record actual command output and investigate all failures before closing the Phase 4 verification gate.
