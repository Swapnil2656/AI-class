# MarketPulse — Project Context

> Give this file to an AI assistant at the start of a new conversation instead of re-explaining the project.
> Part A changes rarely. **Part B must be updated after every task.**

---

## Part A — Project context

### What is the project?
MarketPulse: a B2B sales and marketing intelligence web application built with the MERN stack. It tracks how prospect companies behave on a demo website, scores their buying intent, and helps sales and marketing teams prioritise and convert them. Inspired by Demandbase (account-based marketing); an educational implementation, not a copy.

### What problem does it solve?
A company selling ERP software to jewellery businesses has no central prospect database, cannot see which companies are interested, cannot rank leads, cannot target campaigns, and has no performance dashboard. MarketPulse fixes all six.

### Who are the users?
Admin, Sales Manager, Sales Representative, Marketing Manager. Visitors to the demo website are tracked but do not log in.

### Functional requirements (summary)
1. Authentication, roles, user management
2. Company management with search, filter, sort, pagination
3. Contacts and a 7-stage lead pipeline
4. Demo website and activity tracking
5. Backend intent scoring (0–100, Low/Medium/High)
6. Marketing campaigns with target audiences and analytics
7. Analytics dashboard (8 metrics, 6 charts)
8. Tasks and real-time notifications (Socket.IO)
9. *(Optional)* AI features

Every individual requirement, with its planned code location and test: [traceability.md](./traceability.md).

### Technology stack
MongoDB, Express.js, React, Node.js (JavaScript), Mongoose, JWT, bcrypt, Socket.IO, Recharts, Tailwind CSS. Proposed additions and their approval status: [decisions.md](./decisions.md).

### Expected architecture
Three apps in one repo — `client/` (React SPA), `server/` (layered Express API + Socket.IO + cron jobs), `demo-site/` (static tracked website) — and one MongoDB database. Details: [architecture.md](./architecture.md).

### Constraints
- Must use the MERN stack; primary architecture must stay MERN.
- Business logic (scoring, permissions, analytics) must run on the backend.
- Analytics must use MongoDB aggregation pipelines and real data — nothing hard-coded.
- Real-time notifications must use Socket.IO and also be stored in MongoDB.
- No secrets in the repository.
- Commercial-grade visitor identification is not required; simulated identities are allowed.
- Email and ad delivery for campaigns is not required.

### Assessment objective
Build a working, maintainable, secure application that meets the stated requirements, and be able to explain its database design, API architecture, business logic, and technical decisions.

| Evaluation area | Weight |
|---|---|
| Backend architecture and API development | 20% |
| Frontend UI and React implementation | 15% |
| MongoDB database design | 15% |
| Core business logic | 15% |
| Authentication and authorization | 10% |
| Analytics and advanced functionality | 10% |
| Testing and error handling | 5% |
| Code quality and GitHub repository | 5% |
| Project demonstration and explanation | 5% |

### Expected quality
- Every requirement traced to code and a test.
- Clean layering, no duplicated logic, consistent error responses.
- Role permissions checked on every API call.
- Automated tests for auth, permissions, scoring, campaigns, and analytics.
- Responsive UI with loading, error, and success states.
- Deployed and demonstrable end to end.

### What AI assistants must avoid
- Inventing requirements, endpoints, libraries, or company data.
- Adding dependencies or frameworks the architecture does not call for (e.g. Next.js, NestJS, Redux, PostgreSQL, microservices).
- Calculating business values on the frontend.
- Large unrelated refactors.
- Claiming something works without running it.
- Putting secrets or personal data into code or prompts.

### Unknown — needs an answer
| Question | Needed by |
|---|---|
| Remaining open decisions (Q-03, Q-10) | See [decisions.md](./decisions.md) |

Answered in Task 00: **individual project** (Q-01); **no fixed deadline** (Q-02).

---

## Part B — Current project context *(update after every task)*

```
# Current Project Context — last updated 2026-12-10 (after Task 12)

## Project
MarketPulse — B2B sales and marketing intelligence platform (MERN)

## Tech stack
React, Node.js, Express, MongoDB (Mongoose), Socket.IO

## Architecture
Layered REST API (routes → controllers → services → models), React SPA with
TanStack Query, static demo site with tracker. See docs/architecture.md.

## Completed
- Requirements analysis
- docs/architecture.md
- docs/implementation.md
- docs/ set: README, AGENTS, decisions, traceability, ai-workflow, tasks/
- Task 00: all proposed decisions approved; individual project, no deadline;
  wireframes; client (Vite 8 + React 19) and server/demo-site folder trees
  scaffolded; ESLint 10 + Prettier 3 in both apps; .env.example files

- Task 01: Express 5 app (helmet, CORS allowlist, JSON limit, morgan), env
  validation (Zod, process.loadEnvFile), Mongoose connection with
  sanitizeFilter, ApiError + central errorHandler, validate middleware,
  pagination, constants, rate limiters, GET /api/health, graceful shutdown;
  Jest + Supertest + mongodb-memory-server — 35 tests passing

- Task 02: nine Mongoose models (src/models/, import from models/index.js)
  with every Arch §4.4 index; normalizeDomain() util; deterministic seed
  (npm run seed: 6 users of all roles, 30 companies, 40 leads over 12
  months, activities, 2 campaigns, 15 tasks) — 96 tests passing.
  Intent scores are computed from the seeded activities (Task 08)

- Task 03: /api/auth (register → sales_rep, login rate-limited on failures,
  me, password) and /api/users (Admin CRUD + deactivate, SM sees own team,
  PUT /users/me); authenticate (JWT sub/role/tv) + authorize(...roles);
  accessScope.service (company/contact/lead/activity/task scopes, teamIds,
  operators wrapped in mongoose.trusted); Postman collection in
  docs/postman — 148 tests passing

- Task 04: client shell — BrowserRouter + TanStack Query + Toast + Auth
  providers; apiClient (unwraps envelope, ApiRequestError, 401 → logout);
  ProtectedRoute / GuestRoute / RoleRoute driven by constants/navigation.js;
  AppLayout (off-canvas sidebar < 1024 px); UI kit + DataTable/Pagination/
  SearchInput/SortHeader/FilterBar; Login, Register, Profile, Users pages;
  placeholder pages for Tasks 05–11 — 37 client tests, 148 server tests

- Task 05: /api/companies (list with prefix search, 6 filters, 4 sorts,
  pagination; GET /filters scoped values; create/update A+SM with 409 on
  duplicate domain and active-rep assignee check; archive Admin only);
  CompaniesPage (URL filters, debounced search, sortable intent/revenue,
  role-aware actions) and CompanyDetailsPage (info panel, tabs, intent
  breakdown); Tabs UI component — 185 server tests, 52 client tests

- Task 06: /api/contacts (scoped list with prefix search, CRUD, 409 on
  duplicate email per company, delete unlinks leads) and /api/leads (leadScope,
  status/assignee/company filters incl. assignedTo=unassigned, assignment rules
  per role, contact must match company, convertedAt, notes, delete A+SM;
  notifyLeadChanges stub for Task 10); ContactsPage, LeadsPage ("My leads"
  for reps), LeadDetailsPage (edit form, notes timeline), CompanyPicker,
  Company Details Contacts/Leads tabs — 230 server tests, 68 client tests

- Task 07: demo-site/ (GemLedger ERP: 5 pages, brochure PDF, Simulate visitor
  banner, enquiry form; tracker.js with visitorId/sessionId, UUID eventId and
  one retry); POST /api/activities and /identify (X-Site-Key, rate limited,
  strict Zod, no client repeat_visit/occurredAt); activity.service (company
  resolution, duplicate → 200, repeat_visit once per session, identify
  back-fill, enquiry → contact + website_enquiry lead, Prospect for unknown
  domains); scoring stub intentScoring.recalculate for Task 08;
  GET /api/activities; Company Details Activity timeline (by day, filter, load
  more) — 258 server tests, 73 client tests

- Task 08: intentScoring.service (calculate: one $facet aggregation, each
  scoring type once per session, cap 100; classify; recalculate writes score,
  level, breakdown {count, weight, points} and lastActivityAt, skips stale
  writes, returns previousLevel for Task 10; recalculateAll in the seed);
  IntentBreakdown tab (table, bars, total, cap note); client keeps no
  weights — 275 server tests, 76 client tests

- Task 09: /api/campaigns (CRUD, status filter, archive; changes by creator or
  Admin only; SM read-only; rep 403), matching-companies (audience filter,
  alreadyAdded), accounts (idempotent upsert add, remove, list),
  campaignAnalytics (targeted, contacts, enquiries, converted leads, rate,
  target, weekly trend; end date inclusive; checkTargetReached for Task 10);
  CampaignsPage, CampaignFormModal, CampaignDetailsPage (KPI cards, trend,
  Audience tab) — 314 server tests, 82 client tests

- Task 10: /api/tasks (views pending/overdue/completed by status and due date,
  assignment rules, scoped links, GET/PUT/DELETE), notification.service
  (save then emit, per-recipient dedupeKey), /api/notifications (unread,
  unreadCount, read, read-all), Socket.IO (JWT handshake, user rooms),
  five triggers wired, taskReminders job (node-cron 15 min + startup);
  SocketContext (toast + query refresh), NotificationBell, TasksPage,
  NotificationsPage, "Add follow-up task" on lead and company pages
  — 363 server tests, 95 client tests
- Task 11: GET /api/analytics/dashboard (8 metrics, 6 chart series, all from
  scoped aggregations; widgets shaped per role), DashboardPage with StatCard,
  BarChartCard, LineChartCard, ChartCard (loading, empty, table view);
  Recharts; dashboard refreshes after any change and on live notifications
  — 375 server tests, 103 client tests
- Task 12: security review (route audit, security.test.js: mass assignment,
  operator injection, sensitive fields, limiters; live 429 check; npm audit
  with ws override; no secrets in history), services coverage 98%; error
  messages for picker/bell/mark-read; Modal focus trap; 375 px and keyboard
  checks; docs/api.md; Postman covers every endpoint
  — 405 server tests, 107 client tests

## Current task
Task 12 done. Next: Task 13 — deployment and demo.

## Important decisions
- MERN + JWT + bcrypt + Socket.IO (required by spec)
- All documentation lives in docs/ (D-01)
- ADR-02 to ADR-14 approved 2026-12-09 — see docs/decisions.md
- Individual project, no fixed deadline
- Node.js >= 22.12.0 (dev machine: Node 26.14.0)
- Commit each task directly to main and push; no branches or PRs (D-03 revised)
- Q-06 Admin-only archive; Q-07 prefix search; Q-09 GET /companies/filters
- Task 06: contact delete unlinks leads; company fixed after creation;
  invalid assignee → 400; rep's new lead assigned to the rep
- Q-04 auto-create Prospect for unknown work domains (not free mail);
  Q-08 page_view worth 0 points
- Demo site key is public; TRACKING_SITE_KEY must equal demo-site config
- Task 08: §3.3 scoring approved as written; scoring only on the server
- Q-05 targetConversions = converted leads; campaign changes by creator or
  Admin only; campaign end date counts as a whole day (UTC)
- Task 10: nobody is notified of their own change; unassigned records go to
  Sales Managers; Overdue set only by the job; a linked lead brings its company
- A-03, A-06 confirmed; dashboard has no pie chart (bars compare better);
  reps get no campaign widgets, Marketing Managers no lead widgets

## Pending
- Answers to open questions Q-03, Q-10 (each before its task)
- Task 13 (Task 14 optional)

## Known issues
- An open socket is not closed when its user is deactivated or changes
  password; it receives only that user's own notifications until it
  reconnects (the handshake then refuses it)
- npm audit: 18 moderate advisories in Jest's dev-only glob/minimatch chain
- Wide tables (companies, contacts, users) scroll inside their cards at 375 px

## Next action
Start Task 13 (deployment and demo) on main. Read its task file first; Q-03
(hosting providers) must be answered before it starts.
```
