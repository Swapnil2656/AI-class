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
| ADR-02 | One repo with three apps: `client/`, `server/`, `demo-site/` | Proposed | — |
| ADR-03 | Vite + Tailwind CSS + React Router + Recharts | Proposed *(React Router required; Tailwind and Recharts are allowed options)* | — |
| ADR-04 | TanStack Query for server state; Context for auth, socket, toasts; URL params for filters | Proposed | — |
| ADR-05 | Layered Express 5 backend: routes → middleware → controllers → services → models | Proposed *(separation of logic from routes is required)* | — |
| ADR-06 | MongoDB + Mongoose; references; embedded lead notes; intent score cached on company | Proposed *(MongoDB and Mongoose required)* | — |
| ADR-07 | JWT Bearer token in `localStorage`, ~8 h expiry, `tokenVersion`, no refresh token; bcrypt cost 12 | Proposed *(JWT and bcrypt required)* | — |
| ADR-08 | Two-layer RBAC (role check + data scope); self-registration as `sales_rep`; first Admin from seed | Proposed *(backend RBAC required)* | — |
| ADR-09 | Tracker with public site key; unique `eventId`; server-derived `repeat_visit`; score recomputed once per event type per session, capped at 100 | Proposed *(backend scoring and duplicate protection required)* | — |
| ADR-10 | Socket.IO on the Express server, one room per user; node-cron for reminders | Proposed *(Socket.IO required)* | — |
| ADR-11 | REST + JSON envelope; Axios; Zod on the server; React Hook Form on the client | Proposed *(REST and Axios/Fetch required)* | — |
| ADR-12 | `ApiError` + one central `errorHandler` | Proposed *(central error handling required)* | — |
| ADR-13 | Postman + Jest/Supertest/mongodb-memory-server + Vitest/React Testing Library | Proposed *(Postman required)* | — |
| ADR-14 | Static hosting for client and demo site; persistent Node host for server; MongoDB Atlas | Proposed | — |

## 2. Project decisions

| ID | Decision | Status | Decided on |
|---|---|---|---|
| D-01 | All project documentation, including `README.md` and `AGENTS.md`, lives in `marketpulse/docs/`. **Consequence:** coding agents do not load `docs/AGENTS.md` automatically, so every agent prompt starts with "Read `marketpulse/docs/AGENTS.md` first." | Approved | 2026-12-09, by the developer |
| D-02 | Each feature is specified in `docs/tasks/task-NN-*.md` before implementation; task specs play the role of `description.md`. | Approved | 2026-12-09 |
| D-03 | One branch and one pull request per task; no direct commits to `main`. | Proposed | — |
| D-04 | Planning in a dedicated AI chat; execution by a coding agent; review of every agent report before the next task (see [ai-workflow.md](./ai-workflow.md)). | Proposed | — |

## 3. Open questions

Answer these before the task listed in "Needed by". Record the answer here, then update the affected documents.

| ID | Question | Options | Needed by | Answer |
|---|---|---|---|---|
| Q-01 | Is this an individual or a team project? How many people? | Individual / team of N | Task 00 | — |
| Q-02 | What is the submission deadline and milestone dates? | — | Task 00 | — |
| Q-03 | Which hosting providers? | e.g. Vercel or Netlify + Render or Railway + Atlas | Task 13 | — |
| Q-04 | An enquiry from an unknown company domain should… | (a) stay unattributed *(current design)* · (b) auto-create a Prospect company | Task 07 | — |
| Q-05 | What does `Campaign.targetConversions` count? | Converted leads *(current design)* · enquiries | Task 09 | — |
| Q-06 | May Sales Managers archive companies? | No *(current design)* · Yes | Task 05 | — |
| Q-07 | Company name search method | Text index (whole words) · case-insensitive prefix regex (partial names) | Task 05 | — |
| Q-08 | Track About and Contact page views? | Non-scoring `page_view` event · don't track | Task 07 | — |
| Q-09 | Filter dropdown values (industries, locations) | Proposed `GET /api/companies/filters` · fixed list in constants | Task 05 | — |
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
| 2026-12-09 | Register created. ADR-01 to ADR-14 recorded from `architecture.md`. D-01 and D-02 approved. |
