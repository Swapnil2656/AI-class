# MarketPulse — Requirement Traceability

> Every requirement from the project specification, mapped to where it will be implemented, how it
> will be tested, and its status. Paths are **planned** (from [architecture.md](./architecture.md))
> until the task is done; then replace them with the real file names.
>
> **Task 12 review (2026-12-10):** every row is Done. Known gaps: wide tables scroll inside their
> cards at 375 px (NFR-09); `npm audit` reports 18 moderate advisories in Jest's development-only
> `glob`/`minimatch` chain (no high or critical; none ship to production).
>
> **Status:** Pending · In progress · Done (verified by a passing test or recorded manual check) · Blocked
>
> Server paths are under `server/src/`, test paths under `server/tests/`, client paths under `client/src/`.

---

## Module 1 — Authentication and user management (Task 03, Task 04)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| AUTH-01 | User registration | `services/auth.service.js` `register`; `RegisterPage` | `integration/auth.test.js` — valid, duplicate email, invalid input | 03, 04 | Done (Tasks 03–04) — `auth.test.js`; `RegisterPage` checked in browser and at 375 px |
| AUTH-02 | User login | `auth.service.js` `login`; `LoginPage` | `auth.test.js` — correct, wrong password, unknown email | 03, 04 | Done (Tasks 03–04) — `auth.test.js`, `LoginPage.test.jsx`; checked in browser |
| AUTH-03 | User logout | `AuthContext` `logout()` clears token | Client test — logout clears session and redirects | 04 | Done (Task 04) — `AuthContext.test.jsx`, `AppLayout.test.jsx`; checked in browser |
| AUTH-04 | Passwords hashed, never plain text | `models/User.js` pre-save bcrypt, `select: false` | `unit/user.model.test.js` — stored value is a hash; not in responses | 02, 03 | Done (Tasks 02–03) — no auth/user response contains `password` or `tokenVersion` |
| AUTH-05 | JWT authentication | `auth.service.js` `signToken`; `middleware/authenticate.js` | `auth.test.js` — missing, invalid, expired, outdated token → 401 | 03 | Done (Task 03) |
| AUTH-06 | Protected frontend routes | `routes/ProtectedRoute.jsx`, `RoleRoute.jsx` | Client test — redirect when logged out; block wrong role | 04 | Done (Task 04) — `routes.test.jsx`; checked in browser |
| AUTH-07 | Protected backend APIs | `authenticate` on every protected router | Every `integration/*.test.js` has a 401 case | 03–11 | Done (Tasks 03–12) — every module suite has a 401 case (Task 12 added `tasks.test.js`); route audit: only register, login, health and the two tracking endpoints lack `authenticate` |
| AUTH-08 | Role-based authorization (backend-enforced) | `middleware/authorize.js`, `services/accessScope.service.js` | 403 cases per route; `unit/accessScope.test.js` | 03–11 | Done (Tasks 03–12) — 403 and out-of-scope 404 cases in every module suite; route audit of all 48 routes (decisions.md, Task 12) |
| AUTH-09 | User profile management | `user.service.js` `updateProfile`; `ProfilePage` | `integration/users.test.js` — cannot change own role | 03, 04 | Done (Tasks 03–04) — `ProfilePage` edits name and phone |
| AUTH-10 | Password change | `auth.service.js` `changePassword` | `auth.test.js` — wrong current password; old token rejected | 03, 04 | Done (Tasks 03–04) — checked in browser: other session gets 401 |
| AUTH-11 | Invalid login shows a clear error | Generic 401 message; `LoginPage` error display | `auth.test.js` + client form test | 03, 04 | Done (Tasks 03–04) — `LoginPage.test.jsx` |
| USER-01 | Admin creates, updates, deactivates users and assigns roles | `user.service.js`; `UsersPage` | `users.test.js` — admin allowed, others 403 | 03, 04 | Done (Tasks 03–04) — create, role change, deactivate checked in browser |

## Module 2 — Company and account management (Task 05)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| COMP-01 | Add a company (stored, immediately listed) | `company.service.js` `create`; `CompanyForm` | `integration/companies.test.js` | 05 | Done (Task 05) |
| COMP-02 | View all companies | `company.service.js` `list`; `CompaniesPage` | `companies.test.js` | 05 | Done (Task 05) |
| COMP-03 | View company details | `getById`; `CompanyDetailsPage` | `companies.test.js` — found, 404, out of scope | 05 | Done (Task 05) |
| COMP-04 | Update company | `update` | `companies.test.js` | 05 | Done (Task 05) |
| COMP-05 | Delete or archive company | `archive` (soft delete) | `companies.test.js` — archived hidden from list | 05 | Done (Task 05) |
| COMP-06 | All spec company fields (name … created at) | `models/Company.js` | `unit/company.model.test.js` | 02 | Done (Task 02) |
| COMP-07 | Search by name | `list` `search` param | `companies.test.js` | 05 | Done (Task 05) |
| COMP-08 | Filter by industry, location, size, status | `list` filters | `companies.test.js` — each filter | 05 | Done (Task 05) |
| COMP-09 | Sort by intent score and by revenue | `list` `sort` whitelist + indexes | `companies.test.js` — order asserted | 05 | Done (Task 05) |
| COMP-10 | Server-side pagination | `utils/pagination.js` | `companies.test.js` — `meta` correct | 01, 05 | Done (Task 05) |
| COMP-11 | Search debounced in UI | `hooks/useDebounce.js`, `SearchInput` | Client test | 04, 05 | Done (Task 05) — `SearchInput.test.jsx`, `CompaniesPage.test.jsx` |

## Module 3 — Contact and lead management (Task 06)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| CONT-01 | Add, edit, delete contacts | `contact.service.js`; `ContactsPage` | `integration/contacts.test.js` | 06 | Done (Task 06) |
| CONT-02 | View contacts of a company | `list` `companyId`; Company details Contacts tab | `contacts.test.js` | 06 | Done (Task 06) |
| CONT-03 | Search contacts | `list` `search` (prefix on first name, last name, email) | `contacts.test.js` | 06 | Done (Task 06) |
| CONT-04 | Store designation and contact details | `models/Contact.js` | `unit/contact.model.test.js` | 02 | Done (Task 02) |
| LEAD-01 | Create a lead linked to a company and a contact | `lead.service.js` `create` | `integration/leads.test.js` — contact from other company → 400 | 06 | Done (Task 06) |
| LEAD-02 | Assign leads to sales reps | `create` / `update` `assignedTo` | `leads.test.js` — assign rules per role | 06 | Done (Task 06) |
| LEAD-03 | Seven lead stages | `utils/constants.js` `LEAD_STATUSES`; `models/Lead.js` | `unit/lead.model.test.js` | 02, 06 | Done (Tasks 02, 06) |
| LEAD-04 | Update lead status | `update` | `leads.test.js` | 06 | Done (Task 06) |
| LEAD-05 | Add notes to leads | `addNote` | `leads.test.js` | 06 | Done (Task 06) |
| LEAD-06 | Schedule follow-ups | `nextFollowUpAt` + follow-up tasks (Module 8) | `leads.test.js`, `tasks.test.js`, `LeadDetailsPage.test.jsx` | 06, 10 | Done (Tasks 06, 10) |
| LEAD-07 | Track lead conversion | `convertedAt` set on Converted | `leads.test.js` | 06 | Done (Task 06) |
| LEAD-08 | Reps see and update only assigned leads | `accessScope.leadScope` | `leads.test.js` — other rep's lead → 404 | 06 | Done (Task 06) |
| LEAD-09 | Managers see their team's leads | `accessScope.leadScope` | `leads.test.js` | 06 | Done (Task 06) |

## Module 4 — Website activity and visitor tracking (Task 07)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| TRK-01 | Demo website: home, product, pricing, about, contact, brochure download | `demo-site/*.html`, `assets/brochure.pdf` | Manual check in browser (Task 07) | 07 | Done (Task 07) |
| TRK-02 | Tracking script sends events to the backend | `demo-site/js/tracker.js` | Manual check: events stored for each page, brochure and form | 07 | Done (Task 07) |
| TRK-03 | Record homepage, product, pricing visits | `activity.service.js` `record` | `integration/activities.test.js` | 07 | Done (Task 07) |
| TRK-04 | Record brochure download | `tracker.js` click handler → `record` | `activities.test.js` | 07 | Done (Task 07) |
| TRK-05 | Record contact form submission and create a lead | `record` → `lead.service` `createFromEnquiry` | `activities.test.js` — lead and contact created | 07 | Done (Task 07) |
| TRK-06 | Detect repeated visits | Server-derived `repeat_visit` | `activities.test.js` — exactly one per new session | 07 | Done (Task 07) |
| TRK-07 | Activity fields: company/visitor ID, event type, page, timestamp, session ID, metadata | `models/Activity.js` | `unit/activity.model.test.js` | 02 | Done (Task 02) |
| TRK-08 | Visitor associated with a company (simulated identity) | `activity.service.js` `identify` | `activities.test.js` — back-fill earlier events | 07 | Done (Task 07) |
| TRK-09 | Activities shown in the company timeline | `GET /api/activities?companyId=`; Activity timeline tab | `activities.test.js` + manual check; `ActivityTimeline.test.jsx` | 07 | Done (Task 07) |

## Module 5 — Buying intent scoring (Task 08)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| SCORE-01 | Weights: home 5, product 10, pricing 20, brochure 15, contact 30, repeat 10 | `utils/constants.js` `SCORE_WEIGHTS` | `unit/intentScoring.test.js` | 08 | Done (Task 08) |
| SCORE-02 | Score normalized to max 100 | `intentScoring.calculate` cap | `intentScoring.test.js` — multi-session total = 100 | 08 | Done (Task 08) |
| SCORE-03 | Low 0–39, Medium 40–69, High 70–100 | `intentScoring.classify` | `intentScoring.test.js` — 39/40/69/70 boundaries | 08 | Done (Task 08) |
| SCORE-04 | Spec example (5 events) = 80, High | `calculate` | `intentScoring.test.js` | 08 | Done (Task 08) |
| SCORE-05 | Recalculated automatically on new activity | `activity.service` → `recalculate` | `activities.test.js` — score changes after event | 08 | Done (Task 08) |
| SCORE-06 | Company intent score updated | `recalculate` writes Company | `intentScoring.test.js` | 08 | Done (Task 08) |
| SCORE-07 | Score shown in company list | `IntentBadge` in `CompaniesPage` | Manual check | 08 | Done (Task 08) — `IntentBadge` in list and header; checked in the browser |
| SCORE-08 | Score breakdown in company details | `intentBreakdown`; Intent breakdown tab | `companies.test.js` + manual check | 08 | Done (Task 08) — `IntentBreakdown.test.jsx`; checked in the browser |
| SCORE-09 | Sort companies by intent score | See COMP-09 | `companies.test.js` | 05 | Done (Task 05) |
| SCORE-10 | Scoring on backend only | No scoring code in `client/` | Code review | 08 | Done (Task 08) — client shows server numbers only; event weights removed from `client/src/constants/activities.js` |
| SCORE-11 | No duplicate event processing | Unique `eventId` + per-session counting | `activities.test.js`, `intentScoring.test.js` | 07, 08 | Done (Tasks 07, 08) — duplicate `eventId` stored once; per-session counting in `calculate` |

## Module 6 — Marketing campaigns (Task 09)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| CAMP-01 | Create, edit, delete/archive campaigns | `campaign.service.js`; `CampaignsPage`, `CampaignForm` | `integration/campaigns.test.js` | 09 | Done (Task 09) |
| CAMP-02 | Campaign fields: name … created by | `models/Campaign.js` | `unit/campaign.model.test.js` | 02 | Done (Task 02) |
| CAMP-03 | Define target audience (industry, location, min intent, size) | `campaignTargeting.buildAudienceFilter` | `unit/campaignTargeting.test.js` — spec example | 09 | Done (Task 09) |
| CAMP-04 | Select companies for a campaign | `addAccounts`; Audience tab | `campaigns.test.js` — no duplicates | 09 | Done (Task 09) — adding twice keeps one account (also concurrently) |
| CAMP-05 | View companies in a campaign | `listAccounts` | `campaigns.test.js` | 09 | Done (Task 09) |
| CAMP-06 | Track campaign status (Draft, Active, Completed) | `update` status | `campaigns.test.js` | 09 | Done (Task 09) |
| CAMP-07 | Analytics: targeted companies, contacts, enquiries, converted leads, conversion rate | `campaignAnalytics.service.js` | `unit/campaignAnalytics.test.js` — fixture values | 09 | Done (Task 09) — hand-calculated fixture incl. window edges; checked in the browser |
| CAMP-08 | Only marketing roles manage campaigns | `authorize` on campaign routes | `campaigns.test.js` — Sales Rep 403 | 09 | Done (Task 09) — Sales Rep 403 on every route; Sales Manager read-only; changes by creator or Admin only |

## Module 7 — Analytics dashboard (Task 11)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| DASH-01 | Metrics: total companies, contacts, leads | `analytics.service.getDashboard` (`countDocuments` on scope); `StatCard` | `integration/analytics.test.js` — hand-calculated fixture | 11 | Done (Task 11) |
| DASH-02 | High-intent accounts, active campaigns | `getDashboard` | `analytics.test.js` — archived campaign and company excluded | 11 | Done (Task 11) |
| DASH-03 | Converted leads, conversion rate | `leadTotals` (one `$group` by status; A-03) | `analytics.test.js` — 33.3 % admin, 28.6 % manager, 25 % rep | 11 | Done (Task 11) |
| DASH-04 | Revenue pipeline | `leadTotals` (`estimatedValue` of open leads; A-06) | `analytics.test.js` | 11 | Done (Task 11) |
| DASH-05 | Charts: leads by status, companies by industry, monthly leads | `leadTotals`, `companiesByIndustry`, `monthlyLeads` (`$dateTrunc` by month); `BarChartCard`, `LineChartCard` | `analytics.test.js` — all seven statuses, empty months = 0, window edges; `DashboardPage.test.jsx` | 11 | Done (Task 11) |
| DASH-06 | Charts: campaign performance, high-intent companies, rep performance | `campaignPerformance` (reuses `campaignAnalytics`), `highIntentCompanies`, `repPerformance` (`$lookup` from users) | `analytics.test.js` | 11 | Done (Task 11) |
| DASH-07 | Data from backend APIs and real records; nothing hard-coded | `GET /api/analytics/dashboard`; the client only formats | `analytics.test.js`; `DashboardPage.test.jsx`; live numbers matched direct MongoDB counts | 11 | Done (Task 11) |
| DASH-08 | Updates when records change | Any successful mutation and any live notification invalidate the dashboard query; refetch on window focus | `analytics.test.js` — create and convert change the numbers; `queryClient.test.js`; manual check in the browser | 11 | Done (Task 11) |
| DASH-09 | Users only see data they may access | Every pipeline starts from `accessScope`; role-shaped widgets | `analytics.test.js` — rep, manager and Marketing Manager | 11 | Done (Task 11) |
| DASH-10 | Aggregation pipelines used | `analytics.service.js` (`aggregate`, `countDocuments`; no documents counted in JavaScript) | Code review | 11 | Done (Task 11) |

## Module 8 — Tasks and notifications (Task 10)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| TASK-01 | Create tasks and assign to users | `task.service.js` (`assertAssignable`); `TasksPage`, `TaskFormModal` | `integration/tasks.test.js` — assignment rules per role; `TasksPage.test.jsx` | 10 | Done (Task 10) |
| TASK-02 | Link tasks to companies or leads | `models/Task.js` refs; `task.service.resolveLinks`; "Add follow-up task" on lead and company pages | `tasks.test.js` — out-of-scope link rejected, a lead brings its company; `LeadDetailsPage.test.jsx` | 10 | Done (Task 10) |
| TASK-03 | Due dates, status updates, mark completed | `updateTask`, `completedAt`; Complete button | `tasks.test.js`; `TasksPage.test.jsx` | 10 | Done (Task 10) |
| TASK-04 | View pending and overdue tasks | `listTasks` `view` param; Pending / Overdue / Completed tabs | `tasks.test.js` — views by status and due date | 10 | Done (Task 10) |
| TASK-05 | Statuses Pending, In Progress, Completed, Overdue | `constants.js`; reminder job sets Overdue | `unit/taskReminders.test.js` | 10 | Done (Task 10) |
| NOTIF-01 | Notify: high-intent company identified | `intentScoring.recalculate` → `notification.service` | `integration/notifications.test.js` — once per rise; rep or Sales Managers | 10 | Done (Task 10) |
| NOTIF-02 | Notify: new lead assigned | `lead.service.notifyLeadChanges` → `notify` | `notifications.test.js`; `socket.test.js` — live event | 10 | Done (Task 10) |
| NOTIF-03 | Notify: task approaching due date | `jobs/taskReminders.job.js` | `taskReminders.test.js` — sent once when run twice | 10 | Done (Task 10) |
| NOTIF-04 | Notify: lead status changed | `lead.service.notifyLeadChanges` → `notify` | `notifications.test.js` — rep and manager, never the actor | 10 | Done (Task 10) |
| NOTIF-05 | Notify: campaign reached its target | `campaignAnalytics.notifyIfTargetReached` (uses `checkTargetReached`) | `notifications.test.js` — once per campaign | 10 | Done (Task 10) |
| NOTIF-06 | Real-time delivery with Socket.IO | `sockets/index.js`; `SocketContext`; `NotificationBell` | `integration/socket.test.js` — auth + room; `SocketContext.test.jsx` | 10 | Done (Task 10) |
| NOTIF-07 | Notifications stored in MongoDB; history viewable | `models/Notification.js`; `NotificationsPage` | `notifications.test.js` — own only, read, read all; `NotificationsPage.test.jsx` | 10 | Done (Task 10) |

## Non-functional requirements (Spec §10, §11)

| ID | Requirement | Implementation | Test | Task | Status |
|---|---|---|---|---|---|
| NFR-01 | Centralized error handling, correct status codes | `middleware/errorHandler.js`, `middleware/notFound.js`, `utils/ApiError.js` | `integration/errors.test.js`, `integration/app.test.js` | 01 | Done (Task 01) |
| NFR-02 | Backend input validation | `middleware/validate.js`, `validators/*` | 400 cases in every integration test | 01–11 | Done (Tasks 01–12) — every route with input has a Zod schema; bodies strict; `security.test.js` mass-assignment and operator-injection cases |
| NFR-03 | Validate MongoDB ObjectIds; handle missing records | `validate` params; 404 in services | 400 and 404 cases per route | 01–11 | Done (Tasks 01–12) — invalid ids → 400 and missing or out-of-scope records → 404 in every module suite |
| NFR-04 | No sensitive data in responses | `toJSON` transforms, projections | `integration/security.test.js` — recursive key check of responses | 03–11 | Done (Task 12) — `security.test.js` checks 20 responses for `password` and `tokenVersion`; unknown email and wrong password give the same 401 |
| NFR-05 | Secrets in environment variables | `config/env.js`, `server/.env.example`, `client/.env.example`, `.gitignore` | Task 12 secret check | 00, 12 | Done (Task 12) — Git history scanned: only `.env.example` placeholders and the test-only JWT secret; `.env` files ignored |
| NFR-06 | Server-side pagination, optimized queries (indexes) | `utils/pagination.js`, model indexes | `unit/pagination.test.js`; `getIndexes()` on the seeded DB (Task 02) | 01, 02 | Done (Tasks 01–02) — every Arch §4.4 index exists; company list sort uses `isArchived_1_intentScore_-1` |
| NFR-07 | Loading, error, success messages in UI | `components/ui/*`, `ToastContext` | Client tests + manual check | 04–11 | Done (Tasks 04–12) — Task 12 added error messages to the company picker, notification bell and mark-read; API-down check: "Cannot reach the server" with Try again |
| NFR-08 | Forms with meaningful validation errors | React Hook Form + server error mapping | Client form tests | 04–11 | Done (Tasks 04–12) — every form maps server `details` to its fields; client form tests per page |
| NFR-09 | Responsive layout | Tailwind layouts | Manual check at 375 px | 04–12 | Done (Task 12) — every page checked at 375 px with no page-level horizontal scroll. Known gap: wide tables (companies, contacts, users) scroll inside their cards on phones |
| NFR-10 | Reusable UI components | `components/ui`, `components/data`, `components/charts` | Code review | 04 | Done (Tasks 04–11) — `components/ui`, `components/data`, `components/charts` reused across pages |

## Deliverables (Spec §15)

Tracked in [implementation.md §6](./implementation.md#6-deliverables-checklist).
