# Task 11: Analytics Dashboard

**Status:** Done (2026-12-10) · **Phase:** P11 in [implementation.md](../implementation.md#phase-11--analytics-dashboard) · **Depends on:** Tasks 09, 10 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
A role-aware dashboard with every required metric and chart, computed from real data with MongoDB aggregation pipelines (Spec Module 7).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [implementation.md](../implementation.md) Phase 11 pipeline table
- [decisions.md](../decisions.md) A-03, A-06
- `services/accessScope.service.js`, `services/campaignAnalytics.service.js`

## Requirements
1. `GET /api/analytics/dashboard` returns, scoped to the caller:
   - Metrics: total companies, total contacts, total leads, high-intent accounts, active campaigns, converted leads, conversion rate, revenue pipeline.
   - Charts: leads by status (all seven, zeros included), companies by industry, monthly lead generation (last 12 months, empty months = 0), campaign performance, top high-intent companies, sales rep performance.
2. Queries run in parallel; every pipeline starts from the user's scope filter.
3. Role shaping: rep → personal; Sales Manager → team; Marketing Manager → companies, intent, campaigns; Admin → all.
4. Chart components: `StatCard`, `BarChartCard`, `PieChartCard`, `LineChartCard`, each with loading and empty states. *(Built: `StatCard`, `BarChartCard`, `LineChartCard` and a shared `ChartCard` frame with a table view; no pie — see the Task 11 entry in decisions.md.)*
5. `DashboardPage`: KPI row and charts in a responsive grid; widgets missing from the response are hidden; data refreshes after relevant changes.

## Technical constraints
- Aggregation pipelines only; no fetching all documents into JavaScript to count them.
- Recharts for charts.
- No hard-coded or sample numbers in the client.

## Expected files
| Create | Modify |
|---|---|
| `services/analytics.service.js`, `controllers/analytics.controller.js`, `routes/analytics.routes.js`, `integration/analytics.test.js`, `client/src/components/charts/*`, `features/analytics/*`, `pages/dashboard/DashboardPage.jsx` | `routes/index.js` |

## Acceptance criteria
- [x] Every metric equals a hand-calculated value on a fixed fixture.
- [x] A Sales Rep's dashboard counts only their own records.
- [x] Months with no leads show 0.
- [x] Creating or converting a lead changes the dashboard numbers.
- [x] Dashboard renders at 375 px width.
- [x] `npm test` and `npm run lint` pass.

## Testing
- `integration/analytics.test.js` with a fixture and expected values per role.

## Documentation updates
- [traceability.md](../traceability.md): DASH-01–DASH-10
- [decisions.md](../decisions.md) A-03, A-06 confirmed
- [project-context.md](../project-context.md) Part B

## Out of scope
- Date-range filters, exports, cached roll-ups.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
