# MarketPulse — Decision Register

> This file tracks **the status** of every architectural and project decision.
> The full reasoning (reason, alternatives, trade-offs) for ADR-01 to ADR-14 is in
> [architecture.md §6](./architecture.md#6-architectural-decisions-adr) and is not repeated here.
>
> When a decision is approved or changed: update the row here, update `architecture.md` in the
> same change, and add a line to the change log at the bottom.

**Status values:** **Required** = mandated by the project spec · **Approved** = agreed by the developer/team · **Proposed** = suggested, not yet agreed · **Rejected** · **Superseded**

---

## 1. Architectural decisions

| ID | Decision | Status | Decided on |
|---|---|---|---|
| ADR-01 | MERN stack with JavaScript (ES modules) | Required | Spec §4 |
| ADR-02 | One repo with three apps: `client/`, `server/`, `demo-site/` | Approved | 2026-12-09, by the developer |
| ADR-03 | Vite + Tailwind CSS + React Router + Recharts | Approved *(React Router required; Tailwind and Recharts are allowed options)* | 2026-12-09, by the developer |
| ADR-04 | TanStack Query for server state; Context for auth, socket, toasts; URL params for filters | Approved | 2026-12-09, by the developer |
| ADR-05 | Layered Express 5 backend: routes → middleware → controllers → services → models | Approved *(separation of logic from routes is required)* | 2026-12-09, by the developer |
| ADR-06 | MongoDB + Mongoose; references; embedded lead notes; intent score cached on company | Approved *(MongoDB and Mongoose required)* | 2026-12-09, by the developer |
| ADR-07 | JWT Bearer token in `localStorage`, ~8 h expiry, `tokenVersion`, no refresh token; bcrypt cost 12 | Approved *(JWT and bcrypt required)* | 2026-12-09, by the developer |
| ADR-08 | Two-layer RBAC (role check + data scope); self-registration as `sales_rep`; first Admin from seed | Approved *(backend RBAC required)* | 2026-12-09, by the developer |
| ADR-09 | Tracker with public site key; unique `eventId`; server-derived `repeat_visit`; score recomputed once per event type per session, capped at 100 | Approved *(backend scoring and duplicate protection required)* | 2026-12-09, by the developer |
| ADR-10 | Socket.IO on the Express server, one room per user; node-cron for reminders | Approved *(Socket.IO required)* | 2026-12-09, by the developer |
| ADR-11 | REST + JSON envelope; Axios; Zod on the server; React Hook Form on the client | Approved *(REST and Axios/Fetch required)* | 2026-12-09, by the developer |
| ADR-12 | `ApiError` + one central `errorHandler` | Approved *(central error handling required)* | 2026-12-09, by the developer |
| ADR-13 | Postman + Jest/Supertest/mongodb-memory-server + Vitest/React Testing Library | Approved *(Postman required)* | 2026-12-09, by the developer |
| ADR-14 | Static hosting for client and demo site; persistent Node host for server; MongoDB Atlas | Approved | 2026-12-09, by the developer |

## 2. Project decisions

| ID | Decision | Status | Decided on |
|---|---|---|---|
| D-01 | All project documentation, including `README.md` and `AGENTS.md`, lives in `docs/` (the app folders moved to the repository root on 2026-12-11). **Consequence:** coding agents do not load `docs/AGENTS.md` automatically, so every agent prompt starts with "Read `docs/AGENTS.md` first." | Approved | 2026-12-09, by the developer |
| D-02 | Each feature is specified in `docs/tasks/task-NN-*.md` before implementation; task specs play the role of `description.md`. | Approved | 2026-12-09 |
| D-03 | ~~Every new feature on its own branch with its own pull request.~~ **Revised 2026-12-09 (after Task 04): commit each task directly to `main` and push; no feature branches or pull requests.** See [AGENTS.md §6](./AGENTS.md#6-during-implementation). | Approved (revised) | 2026-12-09, by the developer |
| D-04 | Planning in a dedicated AI chat; execution by a coding agent; review of every agent report before the next task (see [ai-workflow.md](./ai-workflow.md)). | Approved | 2026-12-09, by the developer |

## 3. Open questions

Answer these before the task listed in "Needed by". Record the answer here, then update the affected documents.

| ID | Question | Options | Needed by | Answer |
|---|---|---|---|---|
| Q-01 | Is this an individual or a team project? How many people? | Individual / team of N | Task 00 | **Individual project** (2026-12-09) |
| Q-02 | What is the submission deadline and milestone dates? | — | Task 00 | **No fixed deadline** (2026-12-09) |
| Q-03 | Which hosting providers? | e.g. Vercel or Netlify + Render or Railway + Atlas | Task 13 | — |
| Q-04 | An enquiry from an unknown company domain should… | (a) stay unattributed *(current design)* · (b) auto-create a Prospect company | Task 07 | **(b) Auto-create a Prospect** (2026-12-10), named from the form's company name (or the domain), industry and location "Unknown", 0 employees and revenue; free-mail domains (gmail.com etc.) never create a company |
| Q-05 | What does `Campaign.targetConversions` count? | Converted leads *(current design)* · enquiries | Task 09 | **Converted leads** (2026-12-10): leads of the campaign's companies marked Converted between its start and end dates; `checkTargetReached` compares them with `targetConversions` (null = no target) |
| Q-06 | May Sales Managers archive companies? | No *(current design)* · Yes | Task 05 | **No — Admin only** (2026-12-09) |
| Q-07 | Company name search method | Text index (whole words) · case-insensitive prefix regex (partial names) | Task 05 | **Case-insensitive prefix regex** (2026-12-09); `{ name: "text" }` index replaced by `{ isArchived: 1, name: 1 }` |
| Q-08 | Track About and Contact page views? | Non-scoring `page_view` event · don't track | Task 07 | **Non-scoring `page_view`** (2026-12-10), weight 0 in `SCORE_WEIGHTS` |
| Q-09 | Filter dropdown values (industries, locations) | Proposed `GET /api/companies/filters` · fixed list in constants | Task 05 | **`GET /api/companies/filters`** (2026-12-09), scoped to the user's companies |
| Q-10 | Which optional AI features, and which LLM provider? | None · any of §12.1–12.5 | After Task 13 | — |

## 4. Assumptions to confirm

From [architecture.md §9.4](./architecture.md#94-assumptions). Confirm or correct each before the task that depends on it.

| ID | Assumption | Affects |
|---|---|---|
| A-01 | A Sales Manager's team = reps whose `manager` field points to them | Task 03 |
| A-02 | Company size from employee count: Small < 50, Medium 50–249, Large ≥ 250 | Task 02 |
| A-03 | Dashboard conversion rate = converted leads ÷ total leads × 100 | Task 11 |
| A-04 | A campaign counts enquiries and conversions from its companies between its start and end dates | Task 09 |
| A-05 | Campaign conversion rate = targeted companies with ≥ 1 converted lead ÷ targeted companies × 100 | Task 09 |
| A-06 | Revenue pipeline = sum of `estimatedValue` of leads not Converted or Lost | Task 11 |
| A-07 | "Task approaching due date" = due within 24 hours | Task 10 |
| A-08 | Demo-scale data; one server instance is enough | Task 13 |

## 5. Recording a new decision

Add a row to §1 or §2, and — for an architectural decision — a full entry in `architecture.md §6`:

```markdown
### ADR-NN — <title>
- **Decision:** What was selected?
- **Reason:** Why?
- **Alternatives:** What else was considered?
- **Trade-offs:** Advantages and disadvantages.
```

## 6. Change log

| Date | Change |
|---|---|
| 2026-12-09 | Task 05: Q-06 = Admin-only archive; Q-07 = case-insensitive prefix search (text index on `name` replaced by `{ isArchived: 1, name: 1 }`, which also serves sort by name); Q-09 = `GET /api/companies/filters` (Approved), returning distinct industries and locations within the caller's company scope. A duplicate domain is rejected even when the other company is archived (the unique index covers archived companies). `SearchInput` now follows outside changes to its value (Clear filters, back button). Revenue shown in ₹ (assumption: amounts are rupees). D-03 revised: commit directly to `main`, no PRs. |
| 2026-12-10 | Task 06: deleting a contact unlinks it from its leads (`contact: null`) rather than blocking the delete. A contact's or lead's company cannot be changed after creation. Contact search is a case-insensitive prefix match on first name, last name or email (same approach as Q-07). An assignee who breaks the rules (rep assigning someone else, manager assigning outside their team, inactive or non-rep user) → 400 on `assignedTo`. A rep's new lead is assigned to the rep. `GET /api/leads?assignedTo=unassigned` lists leads with no owner. `notifyLeadChanges` in `lead.service.js` is the empty call site for Task 10 notifications. Contact GET/PUT/DELETE and lead GET/DELETE/notes endpoints moved from Proposed to Approved. |
| 2026-12-10 | Task 07: Q-04 = auto-create a Prospect for an enquiry from an unknown work domain (free-mail domains never create one; such an enquiry uses the visitor's identified company, or stays unattributed); an enquiry from an archived company's domain restores it. Q-08 = non-scoring `page_view`. The tracker sends the identified domain with each event (`domain`), because identify alone cannot attribute a visitor who has no earlier events or who switches simulated companies; company resolution order: form email domain → `domain` → visitor's last attributed activity. `occurredAt` is set by the server, never accepted from the tracker. `repeat_visit` gets the deterministic eventId `repeat_visit:<sessionId>` (stored once even under concurrent requests) and is dated 1 ms before the event that revealed it. Identify answers only `{ identified, updated }` and never names the company (public endpoint). A repeat enquiry from a contact with an open website lead adds a note instead of a second lead; the enquiry message is a note with no author (`Lead.notes.author` no longer required). Website-enquiry leads start at estimated value 0. `POST /api/activities/identify` moved from Proposed to Approved; the timeline omits `visitorId` and `sessionId`. `TRACKING_SITE_KEY` default in `.env.example` matches `demo-site/js/config.js`. |
| 2026-12-10 | Task 08: the §3.3 calculation method moved from Proposed to Approved as written. `intentBreakdown` stores `{ count, weight, points }` per scoring event type (count = sessions). `lastActivityAt` is now set only by `recalculate`, from the latest stored activity of any type, and a recalculation never overwrites a result computed from newer activities. Scoring exists only on the server: the client no longer keeps a copy of the weights, so the activity timeline no longer shows "+N pts" per event; the Intent breakdown tab shows them from the server instead. The seed scores companies through `recalculateAll`. |
| 2026-12-10 | Task 09: Q-05 = converted leads. Editing or archiving a campaign, and adding or removing its companies, is allowed to its creator or an Admin only (other Marketing Managers get 403; they may still read it and preview matching companies); the response's `canEdit` drives the UI. Sales Managers read campaigns and their accounts but cannot preview or change them. Campaign dates are calendar days (`YYYY-MM-DD`, stored as UTC midnight) and the end date counts as a whole day for enquiries and conversions. A company can be added by hand even if it does not match the criteria; unknown or archived companies reject the request; adding a company twice keeps one account. Archiving a campaign keeps its accounts. Campaign details include a weekly trend (Monday weeks, UTC, latest 52 weeks) of enquiries and converted leads. Conversion rate is rounded to one decimal place. All campaign endpoints moved from Proposed to Approved. |
| 2026-12-10 | Task 10: Socket.IO (one room per user, handshake checks the JWT like `authenticate`) and node-cron (every 15 minutes and once at startup, not in tests) added. Notifications are created only by `notification.service.notify`: save first, then emit; inactive recipients skipped; `dedupeKey` stored per recipient; a failure is logged and never undoes the change. Triggers: high intent once per rise to High (the seed's rebuild sends none); `lead_assigned` to the new assignee, never to someone who assigned themselves; a new lead with no owner (e.g. an unassigned website enquiry) to every Sales Manager; `lead_status_changed` to the rep and their manager (Sales Managers when unassigned), never the actor, and not to a new assignee already told; `campaign_target_reached` to the creator once per campaign, for Active campaigns, checked on a conversion, on adding companies and on edits; `task_due_soon` once per task and due date (rescheduling reminds again). Tasks: assignee defaults to the caller (reps and Marketing Managers self only, Sales Managers self or own team, Admin any active user); a linked lead brings its company, even when that company is another rep's; `Overdue` is set only by the job, and moving an overdue task's due date into the future makes it Pending; views use the due date as well as the status; the creator, Sales Managers and Admins may delete. `GET /api/tasks/:id`, task PUT/DELETE and notification PATCH endpoints moved from Proposed to Approved; `GET /api/notifications` takes `unread=true` and returns `meta.unreadCount`. |
| 2026-12-11 | Repository layout flattened at the developer's request: `client/`, `server/`, `demo-site/`, `docs/` and the shared config files moved from `marketpulse/` to the repository root (history kept as renames). `render.yaml` now uses `rootDir: server`; the Vercel projects' Root Directory settings become `client` and `demo-site`. No code changed. |
| 2026-12-11 | Visual redesign of the client, at the developer's request, from a reference design in Claude Design ("MarketPulse UI redesign" canvas; layout patterns from account-based-marketing tools, original look, no third-party branding). Theme tokens in `client/src/styles/index.css`: `brand` (the chart blue `#257de0`; buttons and links use `brand-600`+ for 4.5:1 contrast), `accent` (the chart orange, used for High intent), `navy` (sidebar), `canvas` (page background); Inter for text, Space Grotesk for headings (Google Fonts). Intent badges: High = orange, Medium = blue, Low = gray (was red/amber/gray), so intent never relies on red/green. App shell: navy sidebar with logo and icons. Dashboard: date line, High-intent companies is now a ranked table linking to each company (no separate Table view needed), grid of 3. Companies: search and filters in one card, intent shown as a bar with its badge. Company Details: header card, intent score ring with a one-line reading and a link to the breakdown, company information in a side panel. Data, API and roles unchanged. No new dependencies. |
| 2026-12-11 | Login and sign-up redesigned in the same style: navy brand panel (headline, an illustrative intent card with no real data, three feature points shown only on screens at least 960 px tall) beside the form; on phones the panel shrinks to the logo and tagline above the form. New `PasswordInput` with a Show/Hide button (its label switches between "Show password" and "Hide password"). Form fields, validation and redirects unchanged. |
| 2026-12-10 | Task 12: no feature changes. Security checklist evidence: route audit script listed all 48 routes with their middleware (every route with input has `validate`; public: register, login, health, tracking record/identify); `integration/security.test.js` (25 tests) rejects mass assignment (`role`, `tokenVersion`, `intentScore`, `createdBy`, `convertedAt`, …) and operator injection (login body, query, id, tracking event), finds no `password`/`tokenVersion` in 20 responses and checks the limiter wiring; live check on the dev server: the 11th failed login and the 121st tracking call → 429; `npm audit`: `ws` forced to ≥ 8.23 in both apps, client 0 issues, server 0 high/critical and 18 moderate in Jest's development-only `glob`/`minimatch` (known gap); Git history has no secrets. Services line coverage 98%. Fixes: error messages for the company picker, notification bell and mark-read; `Modal` traps focus (Tab and Shift+Tab stay inside); `mongodb-memory-server` moved to 12. Keyboard check of the Add company modal and an API-down check done in the browser; every page checked at 375 px (wide tables scroll inside their cards — known gap). `docs/api.md` written from a running API; Postman environment renamed to `MarketPulse.postman_environment.json`, `GET /api/health` and more 401/403/404 cases added (every endpoint covered). Architecture v1.0: remaining built items Approved; only the optional AI endpoints stay Proposed. |
| 2026-12-10 | Task 11: A-03 and A-06 confirmed as written (conversion rate to one decimal place; 0 when there are no leads). `GET /api/analytics/dashboard` returns `{ role, metrics, charts }`; widgets a role does not get are left out: Sales Reps get no campaign widgets (they have no campaign access) and no rep comparison; Marketing Managers get no lead widgets (they have no lead access). Every query starts from the caller's scope, so a Sales Manager's lead numbers include unassigned leads, as on the Leads page. Months are UTC calendar months (last 12, current included). Companies by industry shows the top 8 and sums the rest as "Other"; high-intent companies = top 10 with level High; campaign performance = latest 6 Active or Completed campaigns, with the same numbers as Campaign Details; rep performance lists the Admin's every rep or the manager's team, inactive reps only while they hold leads. No pie chart (deviation from the task file's `PieChartCard`): seven statuses and up to nine industries are compared more accurately as bars. Chart colours come from a validated colour-blind-safe palette; every chart has a "Table" view. The dashboard refreshes after any successful change, on a live notification and on window focus. |
| 2026-12-09 | Register created. ADR-01 to ADR-14 recorded from `architecture.md`. D-01 and D-02 approved. |
| 2026-12-09 | Task 00: ADR-02 to ADR-14, D-03 and D-04 approved by the developer. Q-01 = individual project; Q-02 = no fixed deadline. |
| 2026-12-09 | Task 04: client dependencies installed — `react-router` 8 (replaces the plan's `react-router-dom`, which is now only a re-export; needs Node ≥ 22.22, so client `engines` raised), `axios`, `@tanstack/react-query` 5, `react-hook-form` 7, `@hookform/resolvers` 7, `zod` 4, `tailwindcss` 4 + `@tailwindcss/vite`; dev: `vitest` 5, `jsdom`, Testing Library, `@testing-library/jest-dom` pinned to 7.x (8.0.0 was 20 days old). `recharts` and `socket.io-client` deferred to Tasks 11 and 10. Added `GuestRoute` (Login/Register redirect a logged-in user to the page they asked for) and `constants/navigation.js` (one page-access map for sidebar and `RoleRoute`). Notifications page reachable from the bell, not the sidebar (matches the wireframe). |
| 2026-12-09 | Task 03: `jsonwebtoken` 9 installed. `User.phone` added (Task 03 spec: users edit name and phone). Proposed auth/user endpoints marked Approved on implementation. Guards beyond the spec: an Admin cannot deactivate or demote themselves; a Sales Manager with a team cannot change role; deactivating bumps `tokenVersion`; unknown-email logins still run a bcrypt compare (equal timing). The login limiter now counts only failed attempts. `SEED_DEFAULT_PASSWORD` must meet the registration password policy. Tests hash with bcrypt cost 4 (`NODE_ENV=test` only; cost 12 everywhere else). Postman collection started in `docs/postman/` (Deliverable 5). |
| 2026-12-09 | Task 02: `bcrypt` 6 installed (moved from Task 03 because `User` hashes on save). Small model helpers beyond the plan: `Lead` sets/clears `convertedAt` and `Task` sets/clears `completedAt` when status changes; `User` rejects `manager` on non-reps. `readAt` added to the Notification ER diagram (it was already in implementation.md). Seed websites use the reserved `.example` domain and demo logins use `@marketpulse.test`; the seed is deterministic and replaces all data. No architectural decision changed. |
| 2026-12-09 | Task 01: `.env` loaded with Node's built-in `process.loadEnvFile()` (no `dotenv`); `node --watch` instead of `nodemon`; `helmet` pinned to 8.x and `mongodb-memory-server` to 11.x because their new majors (9.0.0, 12.0.0) were published 0–1 days earlier; `jsonwebtoken`/`bcrypt` deferred to Task 03. No architectural decision changed. |
| 2026-12-09 | D-03 made a standing rule by the developer: every new feature on its own branch and PR (recorded in AGENTS.md §6). |
| 2026-12-09 | Task 00: the current Vite React template ships Oxlint; it was replaced with ESLint + Prettier to match the Task 00 spec (same lint setup in both apps). No decision changed. |
