# Task 08: Intent Scoring Engine

**Status:** Done (2026-12-10) · **Phase:** P8 in [implementation.md](../implementation.md#phase-8--intent-scoring-engine) · **Depends on:** Task 07 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
Backend scoring that recalculates a company's intent score whenever activity is recorded, classifies it, stores a breakdown, and shows it in the UI (Spec Module 5).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §3.3, ADR-09
- `services/activity.service.js` (scoring call site), `utils/constants.js` (`SCORE_WEIGHTS`)

## Requirements
1. Weights: homepage 5, product 10, pricing 20, brochure 15, contact form 30, repeat visit 10.
2. `calculate(companyId)` — aggregation: each scoring event type counts once per session; sum over sessions; cap at 100; return `{ score, level, breakdown, raw }`.
3. `classify(score)` — 0–39 Low, 40–69 Medium, 70–100 High.
4. `recalculate(companyId)` — writes `intentScore`, `intentLevel`, `intentBreakdown`, `lastActivityAt`; returns the previous level too (used by Task 10).
5. Called from `activity.service.record` and `identify`; `recalculateAll()` used by the seed script.
6. `IntentBadge` in the companies list and details header.
7. Intent breakdown tab: event type, count, points each, subtotal, total, cap note.

## Technical constraints
- Scoring code exists only on the server.
- Recalculation is from stored activities (never incremental), so it is idempotent.
- Keep the output shape stable — optional advanced scoring (Task 14) replaces only `calculate`.

## Expected files
| Create | Modify |
|---|---|
| `services/intentScoring.service.js`, `unit/intentScoring.test.js`, `client/src/features/companies/components/IntentBadge.jsx`, `IntentBreakdown.jsx` | `services/activity.service.js`, `seed/seed.js`, `CompaniesPage.jsx`, `CompanyDetailsPage.jsx` |

## Acceptance criteria
- [x] Spec example (homepage, product, pricing, brochure, contact form in one session) → 80, High.
- [x] Repeating an event in one session does not change the score.
- [x] Multiple sessions with all events → capped at 100.
- [x] 39 → Low, 40 → Medium, 69 → Medium, 70 → High.
- [x] Duplicate `eventId` does not change the score; recalculating twice gives the same result.
- [x] A demo-site visit updates the company's score in the list after refresh.
- [x] `npm test` and `npm run lint` pass.

## Testing
- `unit/intentScoring.test.js` for every criterion; extend `integration/activities.test.js` to assert the stored score.

## Documentation updates
- [traceability.md](../traceability.md): SCORE-01–SCORE-11
- [project-context.md](../project-context.md) Part B

## Out of scope
- High-intent notification (Task 10), recency decay or company-size weighting (Task 14).

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
