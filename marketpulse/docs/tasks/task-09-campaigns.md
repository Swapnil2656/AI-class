# Task 09: Marketing Campaigns

**Status:** Done (2026-12-10) · **Phase:** P9 in [implementation.md](../implementation.md#phase-9--campaigns) · **Depends on:** Tasks 06, 08 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
Campaign management with target criteria, matching companies, campaign accounts, and campaign analytics (Spec Module 6).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §4.3 (campaigns, campaignaccounts), §5.4 Campaigns
- [decisions.md](../decisions.md) Q-05, A-04, A-05 — confirm first
- `models/Campaign.js`, `models/CampaignAccount.js`

## Requirements
1. CRUD: list (`status`, pagination), create (Admin, Marketing Manager), get, update (creator or Admin), archive.
2. Fields: name, description, target industries, locations, sizes (arrays), minimum intent score, start and end dates, status (Draft, Active, Completed), target conversions, created by.
3. `GET /api/campaigns/:id/matching-companies` — companies matching every non-empty criterion, paginated, with an "already added" flag.
4. `POST /api/campaigns/:id/accounts` (`companyIds`), `GET /api/campaigns/:id/accounts`, `DELETE /api/campaigns/:id/accounts/:companyId`; duplicates ignored.
5. Analytics in `GET /api/campaigns/:id`: targeted companies, contacts targeted, enquiries, converted leads, conversion rate (definitions A-04, A-05).
6. `checkTargetReached(campaign)` returning true/false (notification wired in Task 10).
7. Pages: Campaigns list, Campaign form, Campaign Details (KPI cards, Audience tab with matching companies to add and current accounts to remove).

## Technical constraints
- Analytics use aggregation pipelines.
- Email and ad delivery are not built.

## Expected files
| Create | Modify |
|---|---|
| `validators/campaign.validator.js`, `services/campaign.service.js`, `services/campaignTargeting.service.js`, `services/campaignAnalytics.service.js`, controller, routes, `integration/campaigns.test.js`, `unit/campaignTargeting.test.js`, `unit/campaignAnalytics.test.js`, `client/src/features/campaigns/*`, `pages/campaigns/*` | `routes/index.js`, `App.jsx` |

## Acceptance criteria
- [x] Spec example (Jewellery, India, intent ≥ 60, Medium or Large) returns only matching companies.
- [x] Adding the same company twice keeps one campaign account.
- [x] Analytics numbers equal hand-calculated values on a fixture; the date window is respected.
- [x] Sales Rep → 403 on campaign routes; Sales Manager read-only.
- [x] Postman requests added; `npm test` and `npm run lint` pass.

## Testing
- Unit tests for audience filter and analytics; integration tests for routes and roles.

## Documentation updates
- [traceability.md](../traceability.md): CAMP-01–CAMP-08
- [architecture.md](../architecture.md) §5.4 — Approved campaign endpoints
- [decisions.md](../decisions.md) Q-05
- [project-context.md](../project-context.md) Part B

## Out of scope
- Notification when target reached (Task 10), AI campaign content (Task 14), sending emails.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
