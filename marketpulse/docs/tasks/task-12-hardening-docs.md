# Task 12: Hardening, Testing and API Documentation

**Status:** Done (2026-12-10) · **Phase:** P12 in [implementation.md](../implementation.md#phase-12--hardening-testing-and-documentation) · **Depends on:** Task 11 · **Branch:** `feat/task-12-hardening`

## Objective
Close gaps before deployment: full Spec §14 test coverage, a security review, a responsive and error-handling pass, and the API documentation deliverables.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §7 (security), §5 (API)
- [implementation.md](../implementation.md) §5 (test plan)
- [traceability.md](../traceability.md) — every row not yet Done

## Requirements
1. Every row in [traceability.md](../traceability.md) is Done with a test or recorded manual check, or listed as a known gap.
2. At least 80% line coverage on `server/src/services/`.
3. Security review:
   - every route has the right `authenticate`, `authorize`, `validate`;
   - mass-assignment attempts (`role`, `tokenVersion`, `intentScore`) are rejected;
   - operator injection in query params (`?industry[$ne]=x`) is rejected;
   - no sensitive fields in any response;
   - login and tracking rate limits work;
   - `npm audit` has no high or critical issues;
   - no secrets in Git history.
4. Frontend: every failed request shows a clear message; every page checked at 375 px; forms and modals usable with the keyboard.
5. `docs/api.md`: every endpoint with method, path, roles, inputs, example success and error responses.
6. `docs/postman/`: collection grouped by module plus an environment; login request stores the token automatically; negative tests (400, 401, 403, 404).

## Technical constraints
- Fixes only — no new features.
- Each fix is a small, separate commit.

## Expected files
| Create | Modify |
|---|---|
| `docs/api.md`, `docs/postman/MarketPulse.postman_collection.json`, `docs/postman/MarketPulse.postman_environment.json`, any missing tests | Files with defects found; `docs/architecture.md` (Proposed → Approved), `docs/decisions.md` |

## Acceptance criteria
- [x] All Spec §14 scenarios pass (see [implementation.md §5.2](../implementation.md#52-spec-14-coverage)).
- [x] Coverage report shows ≥ 80% on services (98% lines).
- [x] Security checklist completed with evidence for each item ([decisions.md](../decisions.md) change log, Task 12).
- [x] `api.md` and the Postman collection cover every endpoint.
- [x] `npm test` and `npm run lint` pass in both apps (405 server, 107 client tests).

## Testing
- Full test suites, coverage report, Postman collection run.

## Documentation updates
- [traceability.md](../traceability.md) — all rows
- [architecture.md](../architecture.md) and [decisions.md](../decisions.md) — final statuses
- [README.md](../README.md) §11 — link to `api.md`
- [project-context.md](../project-context.md) Part B

## Out of scope
- New features, performance tuning beyond fixing found problems.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
