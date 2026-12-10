# MarketPulse — Implementation Plan

> **Status:** v0.1 · Planned, not started · Last updated 2026-12-09
>
> This plan turns [`architecture.md`](./architecture.md) into an ordered, buildable sequence of work.
> It does not repeat the architecture: section numbers like **(Arch §3.3)** point to the detail.
> Nothing in this plan is implemented yet.

---

## Table of Contents

1. [Approach](#1-approach)
2. [Phase Overview](#2-phase-overview)
3. [Working Conventions](#3-working-conventions)
4. [Phases](#4-phases)
   - [Phase 0 — Decisions and Repository Setup](#phase-0--decisions-and-repository-setup)
   - [Phase 1 — Backend Foundation](#phase-1--backend-foundation)
   - [Phase 2 — Data Models and Seed Data](#phase-2--data-models-and-seed-data)
   - [Phase 3 — Authentication and User Management](#phase-3--authentication-and-user-management)
   - [Phase 4 — Frontend Foundation](#phase-4--frontend-foundation)
   - [Phase 5 — Companies](#phase-5--companies)
   - [Phase 6 — Contacts and Leads](#phase-6--contacts-and-leads)
   - [Phase 7 — Demo Website and Activity Tracking](#phase-7--demo-website-and-activity-tracking)
   - [Phase 8 — Intent Scoring Engine](#phase-8--intent-scoring-engine)
   - [Phase 9 — Campaigns](#phase-9--campaigns)
   - [Phase 10 — Tasks, Notifications and Real-Time](#phase-10--tasks-notifications-and-real-time)
   - [Phase 11 — Analytics Dashboard](#phase-11--analytics-dashboard)
   - [Phase 12 — Hardening, Testing and Documentation](#phase-12--hardening-testing-and-documentation)
   - [Phase 13 — Deployment and Demo](#phase-13--deployment-and-demo)
   - [Phase 14 — Optional AI Extensions](#phase-14--optional-ai-extensions)
5. [Test Plan](#5-test-plan)
6. [Deliverables Checklist](#6-deliverables-checklist)
7. [Risks and Mitigations](#7-risks-and-mitigations)

---

## 1. Approach

**Build the foundation once, then deliver each business module as a vertical slice** — model → service → API → tests → UI — so every phase ends with something working end to end that can be demonstrated.

Ordering principles:

1. **Backend contract before UI.** Each module's API is built and tested (Jest + Postman) before its pages, as Spec §18 asks ("Test APIs independently before integrating them with React").
2. **Security from day one.** Authentication, role checks, and data scoping (Arch §1.7) land in Phase 3, before any business module, so no module is ever built without them.
3. **Dependencies drive order.** Leads need companies and contacts; scoring needs activities; campaign analytics needs leads and activities; the dashboard needs everything.
4. **One phase = one pull request** (or a small number of PRs), reviewed against the Definition of Done (§3.4).

All paths below are relative to the `marketpulse/` folder of the repository.

---

## 2. Phase Overview

### 2.1 Dependency graph

```mermaid
flowchart TD
    P0["P0 Decisions + repo setup"] --> P1["P1 Backend foundation"]
    P1 --> P2["P2 Models + seed"]
    P2 --> P3["P3 Auth + users"]
    P3 --> P4["P4 Frontend foundation"]
    P3 --> P5["P5 Companies"]
    P4 --> P5
    P5 --> P6["P6 Contacts + leads"]
    P5 --> P7["P7 Demo site + tracking"]
    P7 --> P8["P8 Intent scoring"]
    P6 --> P9["P9 Campaigns"]
    P8 --> P9
    P6 --> P10["P10 Tasks + notifications"]
    P8 --> P10
    P9 --> P11["P11 Analytics dashboard"]
    P10 --> P11
    P11 --> P12["P12 Hardening + docs"]
    P12 --> P13["P13 Deployment + demo"]
    P13 -.-> P14["P14 Optional AI"]
```

Phases on separate branches of the graph (e.g. P6 and P7) can be built in parallel by different team members.

### 2.2 Phase-to-specification map

| Phase | Delivers | Spec modules | Spec milestone |
|---|---|---|---|
| P0 | Confirmed decisions, wireframes, repo skeleton | — | M1 Requirement analysis and UI planning |
| P1 | Express app, config, error handling, test harness | §9 architecture | M3 Backend development |
| P2 | 9 Mongoose models, indexes, seed script | §8 database | M3 Backend development |
| P3 | Register, login, JWT, RBAC, data scope, user admin | Module 1, §5 | M4 Authentication and authorization |
| P4 | React app shell, routing, auth pages, UI kit | §7, §10 | M2 Frontend development |
| P5 | Company CRUD, search, filter, sort, pagination | Module 2 | M2 / M3 |
| P6 | Contacts, leads, pipeline, notes, assignment | Module 3 | M5 Core business functionality |
| P7 | Demo website, tracker, activity ingestion, timeline | Module 4 | M5 |
| P8 | Backend scoring, classification, breakdown | Module 5 | M5 |
| P9 | Campaigns, audience matching, campaign analytics | Module 6 | M5 |
| P10 | Tasks, notification records, Socket.IO, reminders | Module 8 | M6 Advanced functionality |
| P11 | Dashboard metrics and charts | Module 7 | M6 |
| P12 | Full test pass, security review, API docs, Postman | §11, §14 | M7 Testing and deployment |
| P13 | Deployed app, README, demo video | §15 | M7 |
| P14 | AI summary, assistant, NL search, campaign generator | §12 (optional) | — |

---

## 3. Working Conventions

### 3.1 Branches and pull requests

- Each phase has a task specification in `docs/tasks/task-NN-*.md` (Phase N = Task NN). Build from the task file; the checklists below are the overview.

- `main` is always runnable: commit to it only after lint, tests and the manual check pass.
- *Revised 2026-12-09 (D-03):* each task is committed directly to `main` and pushed; no feature branches or PRs.
- Commit messages: `<type>(<scope>): <summary>` — e.g. `feat(companies): add list filters`, `test(scoring): cover session dedupe`.
- Each task's commit message and completion report list: what changed, which phase tasks it completes, how it was tested, and any **Proposed** item from `architecture.md` it relies on.

### 3.2 Local development

| App | Command | Default URL |
|---|---|---|
| server | `npm run dev` (nodemon / `node --watch`) | `http://localhost:5000` |
| client | `npm run dev` (Vite) | `http://localhost:5173` |
| demo-site | any static server, e.g. `npx serve demo-site` | `http://localhost:3000` |
| database | local MongoDB or an Atlas dev cluster | from `MONGODB_URI` |

### 3.3 Scripts each app must provide

| Script | server | client |
|---|---|---|
| `dev` | ✅ | ✅ |
| `start` | ✅ | — |
| `build` | — | ✅ |
| `test` | ✅ Jest | ✅ Vitest |
| `lint` | ✅ | ✅ |
| `seed` | ✅ | — |

### 3.4 Definition of Done (every phase)

A phase is done only when **all** apply:

- [ ] Code follows the layering and consistency rules (Arch §8, R1–R18).
- [ ] Every new protected route has `authenticate`, `authorize(...)`, and `validate(...)` (Arch R5).
- [ ] Every query on user-owned data goes through `accessScope.service` (Arch R6).
- [ ] Automated tests for the phase pass (`npm test` in server and client).
- [ ] New endpoints are added to the Postman collection with at least one success and one failure request.
- [ ] UI shows loading, empty, error, and success states for every new page and form.
- [ ] No secrets committed; `.env.example` updated for any new variable.
- [ ] `architecture.md` updated if a decision changed (Arch R18); new endpoints moved from **Proposed** to approved once reviewed (Arch R17).
- [ ] `traceability.md` rows for the task updated, task file status set, `project-context.md` Part B refreshed.
- [ ] `npm run lint` passes with no errors.

---

## 4. Phases

---

### Phase 0 — Decisions and Repository Setup

**Goal:** Close open questions, produce the Milestone 1 planning artefacts, and create an empty but runnable project skeleton.
**Depends on:** nothing.

#### 0.1 Confirm decisions
Get a yes/no on each item before Phase 1 starts. Record answers in `architecture.md` §9 (move from Proposed/Unknown to Approved).

- [ ] Proposed decisions in Arch §9.3 — especially: Vite + Tailwind + Recharts, TanStack Query, Zod, Bearer token in `localStorage`, self-registration as `sales_rep`, scoring method.
- [ ] Open questions in Arch §9.5:
  - [ ] Individual or team project (decides who owns which phase).
  - [ ] Unknown-domain enquiries: stay unattributed **or** auto-create a Prospect company.
  - [ ] Meaning of `Campaign.targetConversions`.
  - [ ] Whether Sales Managers may archive companies.
  - [ ] Hosting providers.
  - [ ] Which optional AI features (if any) are in scope.

#### 0.2 Planning artefacts (Spec Milestone 1)
- [ ] Application workflow — use the flows in Arch §1.7 and §1.8.
- [ ] ER diagram — use Arch §4.2 (export as image if a file submission is required).
- [ ] Low-fidelity wireframes for: Login, Dashboard, Companies list, Company details, Leads (table + status), Campaign details, Tasks, Notifications. Store in `docs/wireframes/` and add that folder to Arch §2 in the same PR.

#### 0.3 Repository skeleton
- [ ] `marketpulse/.gitignore` — `node_modules/`, `.env`, `.env.*` (but not `.env.example`), `dist/`, `coverage/`, `.DS_Store`.
- [ ] `server/` — `npm init`, `"type": "module"`, folder tree from Arch §2 with empty `src/` subfolders.
- [ ] `client/` — `npm create vite@latest client -- --template react`.
- [ ] `demo-site/` — empty folder structure from Arch §2.
- [ ] `server/.env.example` and `client/.env.example` with every variable from Arch §7.4 (placeholder values only).
- [ ] ESLint + Prettier in both apps with the same formatting settings.
- [ ] Update `docs/README.md` with the verified Node.js version and the install/run commands once they work.

**Done when:** decisions are recorded; `npm install` works in `server/` and `client/`; the Vite starter page loads; nothing secret is tracked by Git.

---

### Phase 1 — Backend Foundation

**Goal:** A running Express 5 server with configuration, database connection, security middleware, uniform responses, centralized errors, and a test harness — but no business modules yet.
**Depends on:** P0.

#### Tasks
- [x] **Dependencies:** `express` 5, `mongoose` 9, `zod` 4, `helmet` 8, `cors`, `express-rate-limit` 8, `morgan`. Dev: `jest` 30, `supertest`, `mongodb-memory-server` 11. *(Done in Task 01: `.env` is loaded with Node's built-in `process.loadEnvFile()` instead of `dotenv`; `node --watch` replaces `nodemon`; `jsonwebtoken` and `bcrypt` are installed in Task 03 where they are first used.)*
- [ ] `src/config/env.js` — load `.env`, validate with a Zod schema, export a frozen `env` object; exit with a clear message if a required variable is missing.
- [ ] `src/config/db.js` — `connectDB()` using `env.MONGODB_URI`; set `mongoose.set('sanitizeFilter', true)` and `strictQuery`.
- [ ] `src/utils/ApiError.js` — `class ApiError extends Error { constructor(status, code, message, details) }` plus helpers `ApiError.notFound()`, `.forbidden()`, `.conflict()`, `.badRequest()`.
- [ ] `src/utils/apiResponse.js` — `ok(res, data, meta)`, `created(res, data)` producing the envelope in Arch §5.2.
- [ ] `src/utils/pagination.js` — parse `page`, `limit` (default 20, max 100), `sort` (whitelist per module) → `{ skip, limit, sort, page }` and `buildMeta(total, page, limit)`.
- [ ] `src/utils/constants.js` — `ROLES`, `COMPANY_SIZES`, `COMPANY_STATUSES`, `LEAD_STATUSES`, `TASK_STATUSES`, `CAMPAIGN_STATUSES`, `EVENT_TYPES`, `SCORE_WEIGHTS`, `INTENT_LEVELS`, `NOTIFICATION_TYPES` (values from Arch §3.3, §3.6, §4.3).
- [ ] `src/middleware/validate.js` — `validate({ body, params, query })`: parse with Zod, replace `req.body` / `req.validatedQuery` with parsed values, throw 400 with field details.
- [ ] `src/middleware/notFound.js` and `src/middleware/errorHandler.js` — mapping table in Arch §5.8; hide stack traces when `NODE_ENV=production`.
- [ ] `src/middleware/rateLimiters.js` — `loginLimiter`, `trackingLimiter`.
- [ ] `src/app.js` — `helmet()`, CORS allowlist (`CLIENT_URL`, `DEMO_SITE_URL`), `express.json({ limit: '100kb' })`, `morgan` (not in test), `GET /api/health`, `routes/index.js`, `notFound`, `errorHandler`.
- [ ] `src/server.js` — `connectDB()` → `http.createServer(app)` → `listen(env.PORT)`; graceful shutdown on `SIGTERM` / `SIGINT` (close server, close Mongo).
- [x] `tests/setup/env.js` (fixed test env values) and `tests/helpers/db.js` `useTestDatabase()` — start `mongodb-memory-server`, connect, clear collections after each test, stop after all. Only integration files that need a database call it.

#### Tests
- `GET /api/health` → 200 envelope.
- Unknown route → 404 envelope.
- `validate` rejects bad input with 400 and field details.
- `errorHandler` maps `ApiError`, Zod errors, `CastError`, and duplicate key `11000` correctly.

**Done when:** `npm run dev` starts and connects to MongoDB; `npm test` passes; a malformed request gets a clean JSON error, never an HTML stack trace.

---

### Phase 2 — Data Models and Seed Data

**Goal:** All nine collections defined with validation, references, timestamps, and indexes; a seed script that creates a working demo dataset.
**Depends on:** P1. Reference: Arch §4.2–§4.4.

#### 2.1 Models (`server/src/models/`)

| File | Key implementation points |
|---|---|
| `User.js` | `email` unique + lowercase; `password` `select: false`; `pre('save')` bcrypt hash (cost 12) only when modified; `comparePassword()`; `role` enum; `manager` ref User; `isActive` default true; `tokenVersion` default 0; `toJSON` removes `password`, `tokenVersion`, `__v`. |
| `Company.js` | Spec fields + `domain`, `assignedTo`, `intentScore` (0–100, default 0), `intentLevel` (default `Low`), `intentBreakdown` (Mixed), `lastActivityAt`, `isArchived`. `pre('validate')`: derive `domain` from `website` (lowercase, strip protocol, `www.`, path) and `size` from `employeeCount`. Indexes from Arch §4.4 including text index on `name`. |
| `Contact.js` | `firstName`, `lastName`, `email`, `phone`, `designation`, `company` (required). Unique `(company, email)`. |
| `Lead.js` | `title`, `company` (required), `contact`, `assignedTo`, `status` enum (default `New`), `estimatedValue` (≥ 0), `source` enum, `notes: [{ text, author, createdAt }]`, `nextFollowUpAt`, `convertedAt`. |
| `Activity.js` | `eventId` unique, `company` (nullable), `visitorId`, `sessionId`, `eventType` enum, `page`, `metadata` (Mixed, size-limited by validator), `occurredAt`. Indexes from Arch §4.4. |
| `Campaign.js` | `name`, `description`, `targetIndustries[]`, `targetLocations[]`, `targetSizes[]`, `minIntentScore` (0–100), `startDate`, `endDate` (validator: end ≥ start), `status` enum, `targetConversions`, `createdBy`, `isArchived`. |
| `CampaignAccount.js` | `campaign`, `company`, `addedBy`; unique `(campaign, company)`. |
| `Task.js` | `title`, `description`, `assignedTo`, `createdBy`, `company`, `lead`, `dueDate`, `status` enum, `completedAt`. |
| `Notification.js` | `recipient`, `type` enum, `title`, `message`, `entityType`, `entityId`, `read` (default false), `readAt`, `dedupeKey` unique + sparse. |

All schemas: `{ timestamps: true }`, enums imported from `utils/constants.js`.

#### 2.2 Seed script (`server/src/seed/seed.js`, `npm run seed`)
- [x] Refuses to run when `NODE_ENV=production`.
- [x] Clears collections, then creates:
  - 1 Admin, 1 Sales Manager, 3 Sales Reps (with `manager` set), 1 Marketing Manager — passwords read from `SEED_DEFAULT_PASSWORD` env var (added to `.env.example`), never hard-coded.
  - ~30 companies across industries (Jewellery, Retail, Manufacturing…), locations (Mumbai, Jaipur, Surat, Delhi…), and sizes; mix of assigned and unassigned.
  - 2–4 contacts per company; ~40 leads across all seven statuses with `estimatedValue` and `createdAt` spread across the last 12 months (for the monthly chart).
  - Activities for ~10 companies, then run the scoring service (after P8) so scores are consistent with activities. *(Done: activities for 20 companies, including `repeat_visit`; scoring call left as a `TODO(Task 08)` in `seed/seedData.js`.)*
  - 2 campaigns (one Active, one Draft) and a few tasks (pending, overdue, completed).
- [x] Prints a summary of what was created (counts and seeded user emails, not passwords).

#### Tests
- Model validation: required fields, enums, `end ≥ start`, password hashed and hidden, `domain` and `size` derivation.
- Unique indexes reject duplicates (`email`, `eventId`, `(campaign, company)`, `(company, email)`).

**Done when:** `npm run seed` builds a realistic dataset; model tests pass; indexes exist (`db.<collection>.getIndexes()`).

---

### Phase 3 — Authentication and User Management

**Goal:** Secure registration, login, current-user, password change, role checks, data scoping, and admin user management.
**Depends on:** P2. Reference: Arch §1.7, §3.6, ADR-07, ADR-08.

#### 3.1 Backend
- [x] `validators/auth.validator.js` — register (`name`, `email`, `password` min 8 with letter + number), login, change password. Strict schemas: `role` is **not** accepted on register.
- [x] `services/auth.service.js`
  - `register(data)` → creates `sales_rep`; 409 on duplicate email.
  - `login(email, password)` → generic 401 `"Invalid email or password"`; 403 if `isActive` false; returns `{ token, user }`.
  - `signToken(user)` → payload `{ sub, role, tv: tokenVersion }`, `expiresIn: env.JWT_EXPIRES_IN`.
  - `changePassword(user, current, next)` → verify current, hash next, `tokenVersion++`, return new token.
- [x] `middleware/authenticate.js` — read Bearer token → `jwt.verify` → load user → reject if missing, inactive, or `tv !== tokenVersion` → `req.user`.
- [x] `middleware/authorize.js` — `authorize(...roles)` → 403 if `req.user.role` not included.
- [x] `services/accessScope.service.js` — one function per resource, each returning a Mongo filter:
  - `companyScope(user)` — sales_rep → `{ assignedTo: user._id, isArchived: false }`; others → `{ isArchived: false }`.
  - `leadScope(user)` — admin → `{}`; sales_manager → `{ assignedTo: { $in: [...teamIds, null] } }`; sales_rep → `{ assignedTo: user._id }`; marketing_manager → no access.
  - `contactScope(user)`, `activityScope(user)`, `taskScope(user)` — built on the above.
  - `teamIds(managerId)` helper (cached per request).
- [x] `services/user.service.js` — list (filters: role, active; sales_manager sees own team only), create (admin sets role), update (role, manager, isActive), deactivate (`isActive=false`, never hard delete), `updateProfile(self)` (name, phone only). *(Task 03 added `User.phone`; an Admin cannot deactivate or demote themselves; a Sales Manager with a team cannot change role; deactivation bumps `tokenVersion`.)*
- [x] Routes: `auth.routes.js` (`register`, `login` with `loginLimiter`, `me`, `password`), `user.routes.js` (`/me` declared **before** `/:id`).

#### 3.2 Tests (Spec §14)
- Register: valid → 201 without password field; duplicate email → 409; `role: "admin"` in body → 400; weak password → 400.
- Login: correct → 200 + token; wrong password and unknown email → same 401 message; inactive user → 403.
- Protected route: no token / bad token / expired token → 401; token issued before password change → 401.
- Role checks: non-admin on `POST /api/users` → 403.
- Scope helpers: unit tests per role.

**Done when:** all auth scenarios in Spec §14 pass in Jest and in Postman; seeded users can log in.

---

### Phase 4 — Frontend Foundation

**Goal:** The React application shell — routing, layouts, auth flow, API client, shared UI components — with working Login, Register, Profile, and User Management pages.
**Depends on:** P3. Reference: Arch §2 (client tree), §3.7, ADR-03, ADR-04.

#### Tasks
- [x] **Dependencies:** `react-router-dom`, `axios`, `@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`, `recharts`, `socket.io-client`, Tailwind CSS. Dev: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`. *(Task 04: `react-router` 8 instead of `react-router-dom` (now only a re-export); `recharts` and `socket.io-client` deferred to Tasks 11 and 10; `@testing-library/jest-dom` added.)*
- [x] `lib/apiClient.js` — Axios instance with `baseURL = VITE_API_URL`; request interceptor adds `Authorization`; response interceptor unwraps `data`, normalizes errors to `{ status, code, message, details }`, and on 401 clears auth and redirects to `/login`.
- [x] `lib/queryClient.js` — sensible defaults (`staleTime` ~30 s, `retry: 1`, no retry on 4xx).
- [x] `context/AuthContext.jsx` — `token`, `user`, `login()`, `logout()`, `isLoading`; on load, if a token exists, call `GET /api/auth/me` before rendering protected routes.
- [x] `context/ToastContext.jsx` + `components/ui/Toast.jsx` — `toast.success()`, `toast.error()`.
- [x] `routes/ProtectedRoute.jsx` and `routes/RoleRoute.jsx` (uses `constants/roles.js`).
- [x] `layouts/AuthLayout.jsx`, `layouts/AppLayout.jsx` — responsive sidebar (collapses on mobile), role-filtered nav items, user menu with logout, notification bell placeholder.
- [x] `App.jsx` — route tree for every page in Spec §7, lazy-loaded pages, `NotFoundPage`.
- [x] **UI kit** (`components/ui/`): `Button`, `Input`, `Select`, `Textarea`, `FormField` (label + error), `Modal`, `ConfirmDialog`, `Badge`, `Spinner`, `EmptyState`, `ErrorState`, `PageHeader`.
- [x] **Data components** (`components/data/`): `DataTable` (columns config, loading skeleton, empty state, row click), `Pagination`, `SearchInput` (debounced via `hooks/useDebounce`), `SortHeader`, `FilterBar`.
- [x] `hooks/useQueryParams.js` — read/write list filters to the URL.
- [x] Pages: `LoginPage`, `RegisterPage`, `ProfilePage` (edit profile + change password), `UsersPage` (admin: table, create/edit modal, role select, deactivate confirm).

#### Tests
- `ProtectedRoute` redirects when logged out; `RoleRoute` blocks wrong role.
- Login form shows field validation and the server's 401 message.
- `DataTable` renders loading, empty, and rows; `Pagination` calls `onChange`.

**Done when:** a seeded user can log in, refresh the page and stay logged in, see only their role's menu items, log out; Admin can create a user and change a role; layout works at phone width.

---

### Phase 5 — Companies

**Goal:** Complete company and account management (Spec Module 2).
**Depends on:** P3, P4.

#### 5.1 Backend
- [ ] `validators/company.validator.js` — create/update body (URL format for website, numbers ≥ 0, enums); list query: `search`, `industry`, `location`, `size`, `status`, `intentLevel`, `assignedTo`, `page`, `limit`, `sort ∈ { intentScore, -intentScore, annualRevenue, -annualRevenue, name, -name, createdAt, -createdAt }`.
- [ ] `services/company.service.js`
  - `list(user, query)` — `companyScope(user)` + filters; `search` uses the text index (or a case-insensitive anchored regex on `name` for partial matches — pick one and document it); projection of table columns; `populate('assignedTo', 'name')`; returns `{ items, meta }`.
  - `getById(user, id)` — scoped; 404 if outside scope; includes `intentBreakdown`.
  - `create(user, data)` — 409 on duplicate `domain`.
  - `update(user, id, data)` — if `assignedTo` changes, verify the assignee is an active `sales_rep`.
  - `archive(user, id)` — sets `isArchived: true`.
  - `getFilterOptions()` — distinct industries and locations (for dropdowns) — **Proposed** endpoint `GET /api/companies/filters`; add to Arch §5.4 if adopted, otherwise use a fixed list.
- [ ] `controllers/company.controller.js`, `routes/company.routes.js` with role lists from Arch §5.4.

#### 5.2 Frontend (`features/companies/`, `pages/companies/`)
- [ ] `companies.api.js`, `companies.hooks.js` (`useCompanies(params)`, `useCompany(id)`, `useCreateCompany`, `useUpdateCompany`, `useArchiveCompany` — mutations invalidate the list).
- [ ] `CompaniesPage` — `FilterBar` (industry, location, size, status, intent level), debounced search, sortable intent and revenue columns, intent score badge coloured by level, pagination, filters stored in URL.
- [ ] `CompanyForm` (create/edit modal) with validation; Archive with `ConfirmDialog`; buttons hidden for roles that cannot use them.
- [ ] `CompanyDetailsPage` — header (status, size, assigned rep), info panel, tabs for **Contacts**, **Leads**, **Activity timeline**, **Intent breakdown** (tabs filled in by P6–P8).

#### Tests
- Filters, search, sort, and pagination return correct records and `meta`.
- Sales Rep sees only assigned companies; GET on another rep's company → 404.
- Marketing Manager cannot create/update (403); only Admin can archive.
- Archived companies disappear from the list.

**Done when:** every search/filter/sort/pagination requirement in Spec Module 2 works against backend data; a new company appears in the list immediately.

---

### Phase 6 — Contacts and Leads

**Goal:** Contact management and the lead pipeline (Spec Module 3).
**Depends on:** P5.

#### 6.1 Backend
- [ ] `contact.service.js` — scoped list (`companyId`, `search` across name/email), CRUD; reps can only create contacts on assigned companies; 409 on duplicate `(company, email)`.
- [ ] `lead.service.js`
  - `list(user, query)` — `leadScope(user)`; filters `status`, `assignedTo`, `companyId`; populate company name, contact name, assignee name.
  - `create(user, data)` — contact must belong to the same company; sales_rep may only assign to self; sales_manager may assign to own team.
  - `update(user, id, data)` — on `status` change: set `convertedAt` when it becomes `Converted` (clear it if it leaves Converted); on `assignedTo` change: validate the assignee. (Notification hooks are added in P10 — leave a clearly named call site.)
  - `addNote(user, id, text)` — push `{ text, author, createdAt }`.
  - `remove(user, id)` — Admin / Sales Manager only.
- [ ] Validators, controllers, routes per Arch §5.4.

#### 6.2 Frontend
- [ ] `ContactsPage` — table with search and company filter; create/edit modal with a company picker (search-as-you-type select).
- [ ] Company details → **Contacts** tab using the same components.
- [ ] `LeadsPage` — table view with status filter and assignee filter; status shown as coloured badges; "My leads" default for reps.
- [ ] Lead detail drawer/page — edit status (select with the seven stages), assignee (managers only), estimated value, next follow-up date, notes timeline + add-note form.
- [ ] Company details → **Leads** tab.

#### Tests
- Rep sees and updates only assigned leads; manager sees team + unassigned; marketing manager gets 403.
- Converting a lead sets `convertedAt`; contact from another company → 400.
- Notes are appended with author and timestamp.

**Done when:** the Spec Module 3 expected behaviour holds — reps update their leads' progress; managers see their team's leads.

---

### Phase 7 — Demo Website and Activity Tracking

**Goal:** A fictional ERP vendor website that sends tracking events, an ingestion API that stores them safely, and an activity timeline in MarketPulse (Spec Module 4).
**Depends on:** P5. Reference: Arch §1.8, §3.4, §3.5, ADR-09.

#### 7.1 Demo website (`demo-site/`)
- [ ] Pages: `index.html`, `product.html`, `pricing.html`, `about.html`, `contact.html` with shared header/footer and simple CSS; fictional brand (e.g. "GemLedger ERP" for jewellery businesses).
- [ ] `assets/brochure.pdf` (a short placeholder PDF) with a download button on product and pricing pages.
- [ ] `contact.html` enquiry form: name, work email, phone, company name, message.
- [ ] "Simulate visitor" banner: input for a company website domain → identify call (makes the demo repeatable without real visitors).
- [ ] `js/config.js` — `API_URL`, `SITE_KEY` (public, not secret).
- [ ] `js/tracker.js`
  - `visitorId` in `localStorage` (UUID via `crypto.randomUUID()`), `sessionId` in `sessionStorage` renewed after 30 min of inactivity.
  - On page load, send the matching page event (`homepage_visit`, `product_page_visit`, `pricing_page_visit`; About/Contact page views send a non-scoring `page_view` **[Proposed]** event type, or are not sent — decide and add to `EVENT_TYPES`).
  - On brochure click → `brochure_download`; on form submit → `contact_form_submission` with form fields in `metadata`.
  - Every event gets a fresh `eventId`; failed sends are retried once with the **same** `eventId` (safe because of the unique index).
  - `identify(domain)` → `POST /api/activities/identify`.

#### 7.2 Backend
- [ ] `middleware/trackingKey.js` — compare `X-Site-Key` header with `env.TRACKING_SITE_KEY` → 401 on mismatch.
- [ ] `validators/activity.validator.js` — `eventId` UUID, `eventType` in client-allowed types (excludes `repeat_visit`), `page` max length, `metadata` small object, `visitorId`, `sessionId`.
- [ ] `services/activity.service.js`
  - `record(payload)`:
    1. Resolve company: from `metadata.email` domain for form submissions, otherwise from the most recent identified activity of this `visitorId`.
    2. Insert activity; on duplicate key `11000` return `{ duplicate: true }` with 200 and stop.
    3. If this is the first event of a new `sessionId` for a visitor that already has earlier sessions → insert a server-generated `repeat_visit` activity (once per session).
    4. If the company is known → `intentScoring.recalculate(companyId)` (wired in P8).
    5. If `contact_form_submission` and company known → `lead.service.createFromEnquiry(...)` (find-or-create contact, create lead `source: website_enquiry`, assign to company's rep if any) — Arch §3.5.
  - `identify(visitorId, domain)` — find company by `domain`; back-fill `company` on all earlier activities of that `visitorId` with `company: null`; recalculate score.
  - `list(user, query)` — scoped timeline (`companyId`, `eventType`, date range), newest first, paginated.
- [ ] Routes: `POST /api/activities` and `POST /api/activities/identify` with `trackingLimiter` + `trackingKey` (no JWT); `GET /api/activities` with `authenticate`.
- [ ] CORS: allow `DEMO_SITE_URL` only for these routes' preflight (or globally via the allowlist).

#### 7.3 Frontend
- [ ] Company details → **Activity timeline** tab: vertical list grouped by day, icon per event type, page and time, "Load more" pagination.

#### Tests
- Valid event → 201 and stored; same `eventId` twice → stored once, second call 200 `duplicate: true`.
- Wrong / missing site key → 401; client-sent `repeat_visit` → 400.
- New session of a returning visitor creates exactly one `repeat_visit`.
- Identify back-fills earlier anonymous activities.
- Contact form submission creates contact + lead.

**Done when:** opening demo pages, downloading the brochure, and submitting the form all appear in the right company's timeline in MarketPulse, and enquiries create leads.

---

### Phase 8 — Intent Scoring Engine

**Goal:** Backend scoring that updates automatically on new activity, with classification and breakdown (Spec Module 5).
**Depends on:** P7. Reference: Arch §3.3.

#### 8.1 Backend — `services/intentScoring.service.js`
- [x] `calculate(companyId)` — pure aggregation, no writes:
  1. `$match` `{ company: companyId, eventType: { $in: scoringTypes } }`
  2. `$group` by `{ sessionId, eventType }` → one row per event type per session
  3. `$group` by `eventType` → `{ count: { $sum: 1 } }`
  4. In JS: `points = count × SCORE_WEIGHTS[eventType]`; `raw = Σ points`; `score = Math.min(100, raw)`.
  5. Return `{ score, level, breakdown: { [eventType]: { count, points } }, raw }`.
- [x] `classify(score)` — `< 40 → Low`, `< 70 → Medium`, else `High` (thresholds from `constants.js`).
- [x] `recalculate(companyId)` — run `calculate`, read previous level, `updateOne` the company (`intentScore`, `intentLevel`, `intentBreakdown`, `lastActivityAt`); return `{ previousLevel, ...result }` so callers can trigger notifications (P10).
- [x] Wire into `activity.service.record` and `identify`; add a `recalculateAll()` used by the seed script.

#### 8.2 Frontend
- [x] `IntentBadge` component (score + level colour) used in the companies table and details header.
- [x] Company details → **Intent breakdown** tab: table of event type, count, points per event, subtotal, total, cap note; small bar chart of points by event type.

#### Tests (unit, highest priority)
- Spec example: one session with homepage, product, pricing, brochure, contact form → **80, High**.
- Same event repeated in one session counts once.
- Two sessions → points for both + `repeat_visit` 10; total capped at **100**.
- Boundaries: 39 → Low, 40 → Medium, 69 → Medium, 70 → High.
- Duplicate `eventId` does not change the score.
- Recalculating twice gives the same result (idempotent).

**Done when:** a visitor session on the demo site changes the company's score in the list within one refresh, the breakdown explains every point, and sorting by intent works.

---

### Phase 9 — Campaigns

**Goal:** Campaign management, audience targeting, and campaign analytics (Spec Module 6).
**Depends on:** P6, P8.

#### 9.1 Backend
- [x] `campaign.service.js` — CRUD; list filter by `status`; archive; only the creator or Admin may edit **[Proposed]**; validate dates.
- [x] `campaignTargeting.service.js`
  - `buildAudienceFilter(campaign)` → `{ isArchived: false, industry: { $in }, location: { $in }, size: { $in }, intentScore: { $gte } }` — skip any empty criterion.
  - `findMatchingCompanies(campaign, page)` → paginated companies + `alreadyAdded` flag per company.
  - `addAccounts(campaignId, companyIds, user)` → `insertMany(..., { ordered: false })`, ignore duplicates, return added count.
  - `removeAccount(campaignId, companyId)`, `listAccounts(campaignId, page)`.
- [x] `campaignAnalytics.service.js` — one aggregation set per campaign (Arch §9.4 assumptions):
  - Targeted companies = count of campaign accounts.
  - Contacts targeted = contacts whose company is in the campaign.
  - Enquiries = `contact_form_submission` activities of targeted companies between `startDate` and `endDate`.
  - Converted leads = leads of targeted companies with `convertedAt` in the window.
  - Conversion rate = targeted companies with ≥ 1 converted lead ÷ targeted companies × 100.
  - `checkTargetReached(campaign)` — returns true when conversions ≥ `targetConversions` (notification wired in P10).
- [x] Routes per Arch §5.4 (`/:id/matching-companies`, `/:id/accounts`).

#### 9.2 Frontend
- [x] `CampaignsPage` — table (name, status badge, dates, targeted count), status filter, create button for Marketing Manager / Admin.
- [x] `CampaignForm` — name, description, multi-selects for industries / locations / sizes, min intent score slider/input, dates, status, target conversions.
- [x] `CampaignDetailsPage`
  - KPI cards: targeted companies, contacts, enquiries, converted leads, conversion rate.
  - **Audience** tab: matching companies with checkboxes → "Add selected"; current accounts with remove.
  - Simple chart of enquiries/conversions (reused in P11).

#### Tests
- Spec example (Jewellery, India, intent ≥ 60, Medium or Large) returns only matching companies.
- Adding the same company twice keeps one record.
- Analytics numbers match hand-calculated seeded data; date window is respected.
- Sales Rep → 403 on campaign routes.

**Done when:** a Marketing Manager can create the spec's example campaign, see the matching companies, add them, and read correct performance numbers.

---

### Phase 10 — Tasks, Notifications and Real-Time

**Goal:** Follow-up task management, persisted notifications, Socket.IO delivery, and time-based reminders (Spec Module 8).
**Depends on:** P6, P8 (and P9 for the campaign-target trigger).

#### 10.1 Tasks — backend
- [x] `task.service.js` — scoped list with `view=pending` (Pending + In Progress), `view=overdue`, `status`, `assignedTo`; create (reps assign to self; managers to own team; Admin anyone); update (status change to Completed sets `completedAt`); delete (creator, Admin, Sales Manager).
- [x] Optional links to `company` / `lead` must be inside the creator's scope.

#### 10.2 Notifications — backend
- [x] `notification.service.js`
  - `notify({ recipients, type, title, message, entityType, entityId, dedupeKey })` → insert (skip on duplicate `dedupeKey`) → emit `notification:new` to each `user:<id>` room.
  - `list(user, page)` + `unreadCount`; `markRead(user, id)`; `markAllRead(user)`.
- [x] `sockets/index.js` — `initSocket(httpServer)`; CORS = `CLIENT_URL`; handshake middleware verifies JWT (same checks as `authenticate`); `socket.join('user:' + id)`; export `getIO()`.
- [x] `server.js` — call `initSocket` and start jobs after DB connect.
- [x] Wire triggers (Arch §5.6):
  - [x] `intentScoring.recalculate` → level changed to `High` → `high_intent_company`.
  - [x] `lead.service` create/update with new assignee → `lead_assigned`.
  - [x] `lead.service` status change → `lead_status_changed` (rep + manager, excluding the actor).
  - [x] `lead.service` conversion → `campaignAnalytics.checkTargetReached` for active campaigns containing that company → `campaign_target_reached` with `dedupeKey: campaign:<id>:target` (also checked when the creator adds companies or edits the campaign).
- [x] `jobs/taskReminders.job.js` (`node-cron`, every 15 min **[Approved — Task 10]**):
  - Tasks due within 24 h, not Completed → `task_due_soon` with `dedupeKey: task:<id>:due-soon:<dueDate>` (a rescheduled task is reminded again). Also runs once at startup.
  - Tasks past `dueDate`, not Completed/Overdue → set `Overdue`.
  - Skip scheduling when `NODE_ENV=test`; export the handler for direct testing.

#### 10.3 Frontend
- [x] `TasksPage` — tabs: Pending, Overdue, Completed; create/edit modal (title, description, due date, assignee for managers, optional company/lead link); "Mark complete" action; overdue rows highlighted.
- [x] "Add follow-up task" button on lead and company details.
- [x] `context/SocketContext.jsx` — connect after login with the token, disconnect on logout; on `notification:new` → toast, increment unread count, invalidate notifications query.
- [x] Notification bell in `AppLayout` (unread badge, dropdown of latest 5, "Mark all read", "View all").
- [x] `NotificationsPage` — paginated list, unread styling, click → mark read and navigate to the related entity, "Mark all read".

#### Tests
- Each of the five triggers creates exactly one notification for the right recipients.
- Reminder job: due-soon notification sent once even if the job runs twice; overdue status applied.
- Socket: connection without a valid token is rejected; emitted event reaches only the recipient's room.
- Task scope: a rep cannot read or update another rep's task.

**Done when:** a rep receives a live toast when a lead is assigned to them, and every notification is also visible later in the Notifications page.

---

### Phase 11 — Analytics Dashboard

**Goal:** Role-aware dashboard with all required metrics and charts, computed by aggregation pipelines (Spec Module 7).
**Depends on:** P9, P10.

#### 11.1 Backend — `services/analytics.service.js`
`getDashboard(user)` runs these in parallel (`Promise.all`), each starting from the user's scope filter:

| Output | Pipeline outline |
|---|---|
| Total companies / contacts / leads | `countDocuments(scope)` |
| High-intent accounts | `countDocuments({ ...companyScope, intentLevel: 'High' })` |
| Active campaigns | `countDocuments({ status: 'Active', isArchived: false })` |
| Converted leads, conversion rate | `$group` leads by status → derive converted ÷ total × 100 |
| Revenue pipeline | `$match` status ∉ {Converted, Lost} → `$sum: estimatedValue` |
| Leads by status | `$group: { _id: '$status', count }` — fill missing statuses with 0 |
| Companies by industry | `$group: { _id: '$industry', count }`, sort desc; top 8, the rest summed as "Other" |
| Monthly lead generation | last 12 months, `$group` by `$dateTrunc: { date: '$createdAt', unit: 'month' }` — fill empty months |
| Campaign performance | per active/completed campaign: targeted, enquiries, converted (reuse `campaignAnalytics`) — latest 6 by start date |
| High-intent companies | top 10 with `intentLevel: 'High'` by `intentScore` within scope |
| Sales rep performance | leads `$group` by `assignedTo` → total, converted, pipeline value → `$lookup` users for names |

Role shaping: Sales Rep → personal numbers only (rep performance and campaign widgets omitted — reps have no campaign access); Sales Manager → team; Marketing Manager → companies, intent, and campaign widgets (no rep performance); Admin → global.

#### 11.2 Frontend
- [x] `components/charts/`: `StatCard`, `BarChartCard`, `LineChartCard` and the shared `ChartCard` frame (title, loading, empty, "Table" view) — no pie chart: seven statuses and up to nine industries read better as bars (decisions.md, Task 11).
- [x] `DashboardPage` — KPI row (8 metrics), then the six charts in a responsive grid; widgets hidden when absent from the response; refetch on window focus and after relevant mutations.

#### Tests
- Each metric equals a hand-computed value on a fixed fixture dataset.
- Sales Rep dashboard only counts their own records.
- Months with no leads appear as 0.

**Done when:** every metric and chart in Spec Module 7 reflects database records, nothing is hard-coded, and numbers change after creating or converting a lead.

---

### Phase 12 — Hardening, Testing and Documentation

**Goal:** Close gaps before deployment: complete test coverage of Spec §14, security review, accessibility/responsive pass, and documentation deliverables.
**Depends on:** P11.

- [x] Run the full test plan (§5); fix failures; target ≥ 80 % line coverage on `services/` (98 %, Task 12).
- [x] Security checklist (Arch §7):
  - [x] Every route reviewed for `authenticate` / `authorize` / `validate` (script: list routes and their middleware).
  - [x] Try mass-assignment (`role`, `tokenVersion`, `intentScore` in bodies) → rejected.
  - [x] Try operator injection in query params (`?industry[$ne]=x`) → rejected.
  - [x] No sensitive fields in any response.
  - [x] Rate limits active on login and tracking.
  - [x] `npm audit` — fix high/critical issues.
  - [x] `git log -p | grep -i` for secrets — none.
- [x] Frontend: failed API requests show meaningful messages (Spec §14); every page checked at 375 px width; keyboard navigation for forms and modals.
- [x] `docs/api.md` — every endpoint: method, path, roles, query/body schema, example success and error responses.
- [x] `docs/postman/` — collection organized by module with an environment (`baseUrl`, `token` set automatically by a login test script), plus negative tests (401, 403, 400, 404).
- [x] Update `architecture.md`: move adopted Proposed items to Approved; record any changed decision.

**Done when:** all Spec §14 scenarios pass; API docs and Postman collection cover every endpoint.

---

### Phase 13 — Deployment and Demo

**Goal:** Publicly reachable application and the final submission package (Spec §15).
**Depends on:** P12. Reference: ADR-14.

- [ ] MongoDB Atlas production cluster; database user with least privilege; network access configured for the server host.
- [ ] Server on a persistent Node host; set all env vars from Arch §7.4; `NODE_ENV=production`; health check on `/api/health`.
- [ ] Client build on a static host with `VITE_API_URL` / `VITE_SOCKET_URL`; SPA fallback to `index.html` for client-side routes.
- [ ] Demo site on a static host; `config.js` points to the production API.
- [ ] CORS allowlist updated with production client and demo-site URLs.
- [ ] Run the seed script against the production database **once** (with a temporary override of the production guard, or a separate `seed:demo` command) to create demo accounts.
- [ ] Smoke test the full end-to-end workflow from Spec §17 on the deployed URLs:
  1. Admin creates users and companies → 2. contacts added → 3. rep manages leads → 4. demo-site visit records activity → 5. score updates → 6. high-intent notification → 7. marketing campaign targets the company → 8. rep completes a follow-up task → 9. dashboard reflects the changes.
- [ ] `docs/README.md` final: features, architecture summary (link to `docs/architecture.md`), setup, env vars, scripts, seeded demo logins (emails only — passwords shared privately), screenshots, deployed URLs.
- [ ] Presentation slides and demo video following the Spec §17 workflow.

**Done when:** the deployed app passes the smoke test and every item in §6 is ticked.

---

### Phase 14 — Optional AI Extensions

**Only after P13.** Each item is independent; build in this order of value. Requires an approved LLM provider and `LLM_API_KEY` (server-side only).

| Feature | Spec | Implementation outline |
|---|---|---|
| AI account summary | §12.1 | `services/ai/accountSummary.service.js`: gather company profile, intent breakdown, last 50 activities, open leads → prompt → short summary; cache on the company with a timestamp; "Generate summary" button on Company Details. |
| Natural-language search | §12.3 | LLM converts the query into a JSON object validated by the **same Zod schema** as the companies list query; then run the normal scoped `company.service.list`. The LLM never queries the database directly. |
| AI sales assistant | §12.2 | Build a candidate list from the rep's scope (high intent, recent activity, overdue follow-ups) → LLM ranks and explains; answers only from provided data. |
| AI campaign generator | §12.5 | Generate description/content drafts from campaign criteria; user edits before saving. |
| Advanced intent scoring | §12.4 | Replace only `intentScoring.calculate` (recency decay, frequency, company size); keep the same output shape so nothing else changes. |

Guardrails: AI routes rate limited per user; inputs and outputs length-limited; responses clearly labelled as AI-generated; the feature degrades gracefully if the API key is missing.

---

## 5. Test Plan

### 5.1 Levels

| Level | Tool | Location | Scope |
|---|---|---|---|
| Unit | Jest | `server/tests/unit/` | Services: scoring, scope helpers, audience filter, analytics calculations |
| Integration | Jest + Supertest + mongodb-memory-server | `server/tests/integration/` | Every route: success, validation failure, 401, 403, 404 |
| Component | Vitest + React Testing Library | `client/src/**/*.test.jsx` | Route guards, forms, DataTable, key pages with mocked API |
| Manual API | Postman | `docs/postman/` | All endpoints, positive and negative |
| End-to-end (manual) | Browser | — | Spec §17 workflow on local and deployed environments |

### 5.2 Spec §14 coverage

| Spec §14 requirement | Covered in phase | Test location |
|---|---|---|
| Registration — valid and invalid | P3 | `integration/auth.test.js` |
| Login — correct and incorrect | P3 | `integration/auth.test.js` |
| Unauthorized API access | P3 + every phase | `integration/*.test.js` (401 cases) |
| Role-based permissions | P3 + every phase | `integration/*.test.js` (403 / scope cases), `unit/accessScope.test.js` |
| Company create / modify / delete | P5 | `integration/companies.test.js` |
| Contact and lead management | P6 | `integration/contacts.test.js`, `integration/leads.test.js` |
| Activity recording | P7 | `integration/activities.test.js` |
| Intent score calculation | P8 | `unit/intentScoring.test.js` |
| Campaign creation and filtering | P9 | `integration/campaigns.test.js`, `unit/campaignTargeting.test.js` |
| Dashboard analytics | P11 | `integration/analytics.test.js` |
| Task creation and completion | P10 | `integration/tasks.test.js` |
| Notification generation | P10 | `integration/notifications.test.js`, `unit/taskReminders.test.js` |
| Frontend handles failed API requests | P4 + P12 | `client` component tests, manual check |

---

## 6. Deliverables Checklist

Maps to Spec §15.

| # | Deliverable | Produced in | Location |
|---|---|---|---|
| 1 | GitHub repository | P0 → P13 | this repository, `marketpulse/` |
| 2 | Project documentation | P0, P12 | `docs/` (README, architecture, decisions, this file, tasks, traceability) |
| 3 | Database design | P0, P2 | `docs/architecture.md` §4 (ER diagram) |
| 4 | API documentation | P12 | `docs/api.md` |
| 5 | Postman collection | P3 → P12 | `docs/postman/` |
| 6 | Environment configuration | P0 | `server/.env.example`, `client/.env.example` |
| 7 | Deployed application | P13 | URLs in `docs/README.md` |
| 8 | Project presentation | P13 | shared separately |
| 9 | Demo video | P13 | link in `docs/README.md` |

---

## 7. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Permission bugs leak data between roles | High — core evaluation area | Scope helpers built and tested in P3 before any module; integration test for every role on every list endpoint. |
| Score inflation or double counting | High — core business logic | Unique `eventId`, per-session counting, recompute-from-source, dedicated unit tests (P8). |
| Dashboard numbers don't match data | Medium | Fixture-based tests with hand-computed expected values (P11); no hard-coded data (Spec §18). |
| Demo site blocked by CORS in production | Medium | Allowlist both origins from env vars; test deployed demo site early in P13. |
| Free-tier server sleeps; Socket.IO disconnects | Medium | Client reconnects automatically; notifications are persisted so nothing is lost; warm up the server before the demo. |
| Cron job runs twice (restart, multiple instances) | Low | `dedupeKey` on notifications; single server instance (Arch §7.7). |
| Scope creep from optional AI features | Medium | AI work starts only after P13 is complete. |
| Secrets committed to Git | High | `.gitignore` in P0, `.env.example` only, secret check in P12; rotate any secret that is ever committed. |
| Proposed decisions change mid-build | Medium | Confirm in P0; any later change updates `architecture.md` in the same PR (Arch R18). |
