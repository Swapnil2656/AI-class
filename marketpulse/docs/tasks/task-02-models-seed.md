# Task 02: Data Models and Seed Data

**Status:** Done (2026-12-09) · **Phase:** P2 in [implementation.md](../implementation.md#phase-2--data-models-and-seed-data) · **Depends on:** Task 01 · **Branch:** `feat/task-02-models-seed`

## Objective
Define all nine Mongoose models with validation, references, timestamps, and indexes, and a seed script that creates a realistic demo dataset.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §4.2 (ER diagram), §4.3 (collection notes), §4.4 (indexes)
- [implementation.md](../implementation.md) Phase 2 model table
- `server/src/utils/constants.js`

## Requirements
1. Models: `User`, `Company`, `Contact`, `Lead`, `Activity`, `Campaign`, `CampaignAccount`, `Task`, `Notification` with every field in architecture §4.2.
2. All schemas use `timestamps: true` and import enums from `constants.js`.
3. `User`: bcrypt hash on save (cost 12) only when the password changes; `comparePassword()`; `password` and `tokenVersion` never serialised.
4. `Company`: derive `domain` from `website` and `size` from `employeeCount` (thresholds A-02 in decisions.md).
5. `Campaign`: `endDate` must not be before `startDate`.
6. Every index in architecture §4.4, including unique indexes.
7. `seed/seed.js` (`npm run seed`): refuses to run in production; creates users of every role (password from `SEED_DEFAULT_PASSWORD`), ~30 companies, contacts, ~40 leads over 12 months in all statuses, activities, 2 campaigns, tasks; prints counts.

## Technical constraints
- No business logic in models beyond small instance helpers.
- No hard-coded passwords anywhere.
- Schema fields must match architecture §4.2; any difference is reported and the ER diagram updated.

## Expected files
| Create | Modify |
|---|---|
| `server/src/models/*.js` (9), `server/src/seed/seed.js`, `server/tests/unit/*.model.test.js` | `server/package.json` (`seed` script), `server/.env.example` |

## Acceptance criteria
- [ ] All nine models exist with the fields in architecture §4.2.
- [ ] Saving a user stores a bcrypt hash; `toJSON()` has no `password` or `tokenVersion`.
- [ ] `https://www.Example.com/about` → `domain: "example.com"`; 120 employees → `size: "Medium"`.
- [ ] Duplicate email / `eventId` / `(campaign, company)` / `(company, email)` are rejected.
- [ ] Campaign with end before start is rejected.
- [ ] `npm run seed` completes and prints counts; seeded users exist for all four roles.
- [ ] `npm test` and `npm run lint` pass.

## Testing
- One unit test file per model covering required fields, enums, derived fields, unique indexes.

## Documentation updates
- [traceability.md](../traceability.md): AUTH-04, COMP-06, CONT-04, LEAD-03, TRK-07, CAMP-02, NFR-06
- [architecture.md](../architecture.md) §4 if any field changed
- [project-context.md](../project-context.md) Part B

## Out of scope
- Services, routes, scoring (seed runs scoring only after Task 08 is done — leave a clear TODO call site).

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
