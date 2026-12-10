# Task 07: Demo Website and Activity Tracking

**Status:** Done (2026-12-10) · **Phase:** P7 in [implementation.md](../implementation.md#phase-7--demo-website-and-activity-tracking) · **Depends on:** Task 05 (Task 06 for lead creation) · **Branch:** committed directly to `main` (D-03 revised)

## Objective
A fictional ERP vendor website that sends tracking events, an ingestion API that stores them safely and links them to companies, and the company activity timeline (Spec Module 4).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §1.8, §3.4, §3.5, ADR-09, §5.4 Activities
- [decisions.md](../decisions.md) Q-04, Q-08 — must be answered first
- `models/Activity.js`, `services/lead.service.js`, `services/contact.service.js`

## Requirements
1. Demo site pages: home, product, pricing, about, contact; shared header/footer; brochure PDF download on product and pricing pages.
2. Contact form: name, work email, phone, company name, message.
3. "Simulate visitor" banner taking a company website domain.
4. `tracker.js`: `visitorId` (localStorage), `sessionId` (sessionStorage, new after 30 min idle), UUID `eventId` per event, page events on load, brochure and form events, one retry with the same `eventId`, `identify(domain)`.
5. `POST /api/activities` and `POST /api/activities/identify`: no JWT; site-key header check; rate limited; strict validation; client may not send `repeat_visit`.
6. `activity.service.record`: resolve company → insert (duplicate `eventId` → 200 `{ duplicate: true }`, nothing else happens) → server-created `repeat_visit` once per new session of a returning visitor → call scoring (stub until Task 08) → for contact forms, find-or-create contact and create a `website_enquiry` lead.
7. `identify`: find company by domain, back-fill earlier anonymous activities of that visitor.
8. `GET /api/activities` (authenticated, scoped): `companyId`, `eventType`, date range, newest first, paginated.
9. Activity timeline tab in Company Details (grouped by day, icon per event type, load more).

## Technical constraints
- Demo site is static HTML, CSS, and vanilla JavaScript — no framework.
- `demo-site/js/config.js` holds only the API URL and public site key.
- Unknown-domain enquiries handled per Q-04: a Prospect company is created (free-mail domains never create one).

## Expected files
| Create | Modify |
|---|---|
| `demo-site/*.html`, `demo-site/css/*`, `demo-site/js/config.js`, `demo-site/js/tracker.js`, `demo-site/assets/brochure.pdf`, `middleware/trackingKey.js`, `validators/activity.validator.js`, `services/activity.service.js`, `controllers/activity.controller.js`, `routes/activity.routes.js`, `integration/activities.test.js`, `client/src/features/activities/*` | `services/lead.service.js` (`createFromEnquiry`), `routes/index.js`, `utils/constants.js` (per Q-08), `CompanyDetailsPage.jsx` |

## Acceptance criteria
- [x] Opening each demo page, downloading the brochure, and submitting the form create activities visible in the company's timeline.
- [x] Same `eventId` sent twice → stored once.
- [x] Missing or wrong site key → 401; client-sent `repeat_visit` → 400.
- [x] A returning visitor's new session creates exactly one `repeat_visit`.
- [x] Identify back-fills earlier anonymous events.
- [x] Contact form creates a contact and a `website_enquiry` lead.
- [x] `npm test` and `npm run lint` pass.

## Testing
- `integration/activities.test.js` covering every criterion; manual check in the browser network tab.

## Documentation updates
- [traceability.md](../traceability.md): TRK-01–TRK-09, SCORE-11 (eventId part)
- [decisions.md](../decisions.md) Q-04, Q-08 answers
- [project-context.md](../project-context.md) Part B

## Out of scope
- Score calculation (Task 08), notifications (Task 10), IP-based company identification.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
