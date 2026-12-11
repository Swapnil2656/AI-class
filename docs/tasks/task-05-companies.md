# Task 05: Company and Account Management

**Status:** Done (2026-12-09) · **Phase:** P5 in [implementation.md](../implementation.md#phase-5--companies) · **Depends on:** Tasks 03, 04 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
Complete company management (Spec Module 2): CRUD, archive, search, filter, sort, and server-side pagination, with role-based access, plus the Companies and Company Details pages.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §3.6, §4.3–§4.5, §5.4 Companies
- [decisions.md](../decisions.md) Q-06, Q-07, Q-09 — must be answered first
- `models/Company.js`, `services/accessScope.service.js`, `components/data/*`

## Requirements
1. `GET /api/companies` with `search`, `industry`, `location`, `size`, `status`, `intentLevel`, `assignedTo`, `page`, `limit`, `sort` (whitelist: intent score, revenue, name, created date — both directions).
2. `POST /api/companies` and `PUT /api/companies/:id` (Admin, Sales Manager); duplicate domain → 409; `assignedTo` must be an active Sales Rep.
3. `GET /api/companies/:id` includes `intentBreakdown`; out-of-scope → 404.
4. `DELETE /api/companies/:id` archives (Admin only — Q-06 answered No).
5. Archived companies are excluded from lists.
6. Sales Rep sees only assigned companies; Marketing Manager has read access.
7. `CompaniesPage`: filter bar, debounced search, sortable intent and revenue columns, intent badge, pagination; filters kept in the URL.
8. Create/edit modal with validation; archive with confirmation; actions hidden for roles without permission.
9. `CompanyDetailsPage`: header, info panel, tabs for Contacts, Leads, Activity, Intent breakdown (tabs filled by Tasks 06–08).

## Technical constraints
- Filtering, sorting, and pagination happen on the server.
- Use existing UI and data components; no new table library.
- Filter dropdown source per Q-09: `GET /api/companies/filters` (distinct values within the user's scope).

## Expected files
| Create | Modify |
|---|---|
| `validators/company.validator.js`, `services/company.service.js`, `controllers/company.controller.js`, `routes/company.routes.js`, `integration/companies.test.js`, `client/src/features/companies/*`, `pages/companies/*` | `routes/index.js`, `App.jsx`, `docs/architecture.md` §5.4 if a filters endpoint is added |

## Acceptance criteria
- [x] A new company appears in the list immediately.
- [x] Each filter, search, both sorts, and pagination return correct records and `meta`.
- [x] Sales Rep sees only assigned companies; another rep's company → 404.
- [x] Marketing Manager create/update → 403; only allowed roles can archive.
- [x] Archived companies are hidden.
- [x] Postman requests added (success + 400/401/403/404).
- [x] `npm test` and `npm run lint` pass in both apps.

## Testing
- `integration/companies.test.js` with fixtures covering every filter and role.

## Documentation updates
- [traceability.md](../traceability.md): COMP-01–COMP-11, SCORE-09
- [decisions.md](../decisions.md) Q-06, Q-07, Q-09 answers
- [project-context.md](../project-context.md) Part B

## Out of scope
- Contacts, leads, activity timeline, scoring logic (later tasks).
- Bulk import (CSV).

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
