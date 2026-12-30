# Phase 6 Verification Checklist

Phase 6 was merged in PR #5. The implementation is present on main; verification remains open until fresh command output is recorded in a local checkout with dependencies installed.

## Environment

- [ ] Record Node.js version (supported: ^22.12.0 || ^24.0.0 || >=26.0.0).
- [ ] Record npm version.
- [ ] Confirm dependencies are installed from the committed lockfile.
- [ ] Confirm the working tree is clean before local verification.

## Required commands

Run from the repository root:

- [ ] npm run typecheck
- [ ] npm test
- [ ] npm run build
- [ ] npm run check

## Evidence record

| Command | Date/time | Exit code | Test summary / notes |
|---|---|---:|---|
| npm run typecheck | Pending | — | Fresh local output required. |
| npm test | Pending | — | Includes adversarial child-process tests. |
| npm run build | Pending | — | Confirms the production worker entrypoint is emitted. |
| npm run check | Pending | — | Full typecheck, test, and build gate. |

## Phase 6 implementation checklist

- [x] Merged implementation in PR #5.
- [x] Fixed input, concurrency, deadline, output, and V8 old-space limits.
- [x] Child-process worker with strict JSON IPC.
- [x] Static formula-ID lookup in the worker.
- [x] Parent-enforced hard termination deadline.
- [x] Worker stdout/stderr suppressed and child environment allowlisted.
- [x] Stable worker error-code mapping with diagnostic redaction.
- [x] Shared process-wide execution gate across service instances.
- [x] Aggregate output-size enforcement.
- [x] Adversarial tests for worker timeout, malformed IPC, error redaction, and oversized output.
- [ ] Fresh typecheck, test, build, and full-check evidence reviewed.

## Resource-limit interpretation

The worker is started with a 64 MiB V8 old-space setting. This is not a total RSS or native-memory limit. Cloud Run/container memory and CPU quotas are implemented in Phase 8 and still require real deployment verification.

Do not mark Phase 6 verified based on a merged PR alone. Record actual command output and investigate all failures before closing this verification gate.
