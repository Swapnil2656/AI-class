# Task 06: Contacts and Leads

**Status:** Done (2026-12-10) · **Phase:** P6 in [implementation.md](../implementation.md#phase-6--contacts-and-leads) · **Depends on:** Task 05 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
Contact management and the seven-stage lead pipeline with assignment, notes, follow-up dates, and conversion tracking (Spec Module 3).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §3.6, §4.3 (contacts, leads), §5.4 Contacts and Leads
- `models/Contact.js`, `models/Lead.js`, `services/accessScope.service.js`, `features/companies/*`

## Requirements
1. Contacts API: list (`companyId`, `search` across name and email, pagination), create, get, update, delete; duplicate `(company, email)` → 409; reps only on assigned companies.
2. Leads API: list (`status`, `assignedTo`, `companyId`, pagination) with company, contact, and assignee names; create; get; update; delete (Admin, Sales Manager); `POST /api/leads/:id/notes`.
3. Lead contact must belong to the lead's company → otherwise 400.
4. Assignment rules: rep → self only; Sales Manager → own team; Admin → anyone; assignee must be an active Sales Rep.
5. Status change to Converted sets `convertedAt`; leaving Converted clears it.
6. Leave a clearly named call site for notifications (wired in Task 10).
7. `ContactsPage` and the Company Details Contacts tab.
8. `LeadsPage` (status and assignee filters, "My leads" default for reps) and lead detail (status, assignee for managers, value, follow-up date, notes timeline and add-note form); Company Details Leads tab.

## Technical constraints
- All lead and contact queries go through `accessScope`.
- Notes stay embedded in the lead document.

## Expected files
| Create | Modify |
|---|---|
| `validators/contact.validator.js`, `validators/lead.validator.js`, `services/contact.service.js`, `services/lead.service.js`, controllers, routes, `integration/contacts.test.js`, `integration/leads.test.js`, `client/src/features/contacts/*`, `features/leads/*`, `pages/contacts/*`, `pages/leads/*` | `routes/index.js`, `App.jsx`, `pages/companies/CompanyDetailsPage.jsx` |

## Acceptance criteria
- [x] Reps view and update only their assigned leads; another rep's lead → 404.
- [x] Sales Managers see their team's leads and unassigned leads; Marketing Manager → 403 on leads.
- [x] Contact from another company → 400; duplicate contact → 409.
- [x] Converting a lead sets `convertedAt`.
- [x] Notes show author and time.
- [x] Postman requests added; `npm test` and `npm run lint` pass.

## Testing
- `integration/contacts.test.js`, `integration/leads.test.js` — every role and each rule above.

## Documentation updates
- [traceability.md](../traceability.md): CONT-01–CONT-04, LEAD-01–LEAD-09
- [project-context.md](../project-context.md) Part B

## Out of scope
- Notifications (Task 10), follow-up tasks (Task 10), lead creation from the website (Task 07), Kanban board view.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
