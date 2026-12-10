# MarketPulse

**AI-powered B2B sales and marketing intelligence platform** · *Build. Analyze. Prioritize. Convert.*

> **Current status: Task 11 done — role-aware analytics dashboard (8 metrics, 6 charts from aggregation pipelines, table views, live refresh); hardening, testing and documentation next (Task 12).** Commands marked *Verified*
> have been run successfully; anything not yet built is marked *Planned*. This file only states
> verified facts.

---

## 1. Project overview

MarketPulse helps a B2B company find out which potential customer companies are interested in its product, rank them by buying intent, and turn them into customers. It is an educational MERN implementation of the ideas behind account-based marketing platforms such as Demandbase — not a copy of the commercial product.

The example business is a company selling **ERP software to jewellery manufacturers, wholesalers, and retailers**.

## 2. Problem statement

The business today:

- has no central database of potential customer companies;
- cannot see which companies are interested in its product;
- cannot tell which companies are most likely to buy;
- leaves sales reps guessing which leads to call first;
- cannot pick the right audience for marketing campaigns;
- gives managers no single view of sales and marketing performance.

MarketPulse solves this by tracking prospect activity on a demo website, scoring each company's buying intent on the backend, and giving each role the screens and alerts it needs.

## 3. Users and roles

| Role | Main use |
|---|---|
| Admin | Manages users and roles, sees everything, system settings |
| Sales Manager | Assigns companies and leads to reps, monitors team performance |
| Sales Representative | Works assigned companies and leads, logs notes, manages follow-ups |
| Marketing Manager | Creates campaigns, targets companies, tracks campaign results |

Permissions are enforced on the backend. See [architecture.md §3.6](./architecture.md#36-roles-and-permissions).

## 4. Features

| # | Module | Key features | Status |
|---|---|---|---|
| 1 | Authentication and users | Register, login, logout, JWT, bcrypt, role-based access, profile, change password | Done (Tasks 03–04) |
| 2 | Companies | CRUD, archive, search, filter, sort, server-side pagination | Done (Task 05) |
| 3 | Contacts and leads | Contacts per company, 7-stage lead pipeline, assignment, notes, follow-ups | Done (Tasks 06, 10) |
| 4 | Activity tracking | Demo ERP website, tracking script, company activity timeline | Done (Task 07) |
| 5 | Intent scoring | Backend score (0–100), Low/Medium/High, breakdown, duplicate protection | Done (Task 08) |
| 6 | Campaigns | Target criteria, matching companies, campaign accounts, campaign analytics | Done (Task 09) |
| 7 | Analytics dashboard | 8 metrics, 6 charts, aggregation pipelines, role-scoped data | Done (Task 11) |
| 8 | Tasks and notifications | Follow-up tasks, overdue tracking, Socket.IO real-time notifications | Done (Task 10) |
| — | AI extensions *(optional)* | Account summary, sales assistant, natural-language search, campaign generator | Not planned yet |

## 5. Tech stack

| Layer | Required by the spec | Proposed (awaiting approval) |
|---|---|---|
| Frontend | React, JavaScript, React Router, Axios, Tailwind or Bootstrap, Recharts or Chart.js | Vite, Tailwind CSS, Recharts, TanStack Query, React Hook Form |
| Backend | Node.js, Express, REST, JWT, bcrypt, Mongoose, Socket.IO | Express 5, Zod, helmet, express-rate-limit, node-cron |
| Database | MongoDB (Atlas or local) | MongoDB Atlas |
| Testing | Postman | Jest, Supertest, mongodb-memory-server, Vitest, React Testing Library |
| Tools | Git, GitHub | ESLint, Prettier |

Reasons for each choice: [architecture.md §6](./architecture.md#6-architectural-decisions-adr). Approval status: [decisions.md](./decisions.md).

## 6. Prerequisites

- Node.js **≥ 22.12.0** and npm (set in each `package.json` `engines`; verified on Node 26.14.0, npm 11.21.3)
- MongoDB — local install or a MongoDB Atlas cluster, reachable at `MONGODB_URI` (needed to run the server; tests use an in-memory MongoDB)
- Git

## 7. Repository layout

```
marketpulse/
├── client/      React single-page app (Vite, Tailwind, React Router, TanStack Query)
├── server/      Express API, Socket.IO, scheduled jobs (empty tree — code from Task 01)
├── demo-site/   GemLedger ERP — fictional vendor website with tracking script (static HTML, CSS, JS)
├── docs/        All project documentation (this folder)
├── .gitignore
└── .prettierrc.json   Shared formatting rules for both apps
```

Full tree with responsibilities: [architecture.md §2](./architecture.md#2-folder-structure).

## 8. Installation *(Verified)*

```bash
cd marketpulse/server && npm install
```
```bash
cd marketpulse/client && npm install
```

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`, then fill in real values.

## 9. Environment variables *(Verified)*

| App | Variable | Purpose |
|---|---|---|
| server | `PORT` | API port |
| server | `MONGODB_URI` | Database connection string |
| server | `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing and lifetime |
| server | `CLIENT_URL`, `DEMO_SITE_URL` | CORS allowlist |
| server | `TRACKING_SITE_KEY` | Key expected from the demo site |
| server | `SEED_DEFAULT_PASSWORD` | Password for seeded demo users (development only) |
| server | `NODE_ENV` | `development`, `test` or `production` |
| server | `LLM_API_KEY` | Optional AI features (Task 14); leave empty |
| client | `VITE_API_URL`, `VITE_SOCKET_URL` | API and Socket.IO URLs |

Never commit `.env` files. Full list: [architecture.md §7.4](./architecture.md#74-environment-variables-and-secrets).

## 10. Running the application

| App | Command | URL | Status |
|---|---|---|---|
| Client | `npm run dev` (in `client/`; needs the API running) | http://localhost:5173 | Verified |
| Client build | `npm run build` (in `client/`) | — | Verified |
| Lint | `npm run lint` (in `server/` and `client/`) | — | Verified |
| Format | `npm run format` / `npm run format:check` (both apps) | — | Verified |
| Server | `npm run dev` (in `server/`, auto-restarts) or `npm start` | http://localhost:5000/api/health | Verified |
| Demo site | `python3 -m http.server 3000 --directory demo-site` (or `npx serve demo-site`); needs the API running, with `TRACKING_SITE_KEY` in `server/.env` equal to `SITE_KEY` in `demo-site/js/config.js` | http://localhost:3000 | Verified (Python server) |
| Seed data | `npm run seed` (in `server/`) — **replaces all data** in `MONGODB_URI`; refuses when `NODE_ENV=production` | — | Verified |
| API manual tests | Import `docs/postman/MarketPulse.postman_collection.json` and `MarketPulse.postman_environment.json`; set `password` to `SEED_DEFAULT_PASSWORD`; run in order | — | Requests verified against the running API (not yet run inside the Postman app) |
| Server tests | `npm test` / `npm run test:coverage` (in `server/`) | — | Verified |
| Client tests | `npm test` (in `client/`, Vitest) | — | Verified |

## 11. API overview

REST API under `/api`, JSON responses, JWT in the `Authorization` header. Endpoint groups: `auth`, `users`, `companies`, `contacts`, `leads`, `activities`, `campaigns`, `tasks`, `notifications`, `analytics`.

Full reference — every endpoint with roles, inputs, and example success and error responses: [api.md](./api.md). Endpoint list with design status: [architecture.md §5.4](./architecture.md#54-endpoints). Postman collection and environment: [`postman/`](./postman/).

## 12. Database overview

Nine MongoDB collections: `users`, `companies`, `contacts`, `leads`, `activities`, `campaigns`, `campaignaccounts`, `tasks`, `notifications`.

Main relationships: a company has many contacts, leads, and activities; leads and companies are assigned to users; campaigns target companies through `campaignaccounts`; tasks link to users and optionally to a company or lead; notifications belong to one user.

ER diagram and indexes: [architecture.md §4](./architecture.md#4-database-architecture).

## 13. Development conventions

- Layering: routes → controllers → services → models; business logic only in services.
- Every protected route: `authenticate` → `authorize` → `validate`.
- Each task is committed directly to `main` and pushed (D-03 revised 2026-12-09); commit messages `type(scope): summary`.
- Every task is specified in `docs/tasks/` before it is built.

Full rules: [AGENTS.md](./AGENTS.md) and [architecture.md §8](./architecture.md#8-architecture-consistency-rules).

## 14. Documentation index

| File | Purpose | Update when |
|---|---|---|
| [README.md](./README.md) | What the project is and how to run it (verified facts only) | A feature or command is verified |
| [project-context.md](./project-context.md) | Context for AI assistants and the current-status summary | After each task |
| [AGENTS.md](./AGENTS.md) | Rules for AI coding agents | Rules change |
| [architecture.md](./architecture.md) | Technical design and reasons | An approved design changes |
| [decisions.md](./decisions.md) | Status of every decision and open question | A decision is approved or changed |
| [implementation.md](./implementation.md) | Phase-by-phase build plan | Plan or order changes |
| [tasks/](./tasks/) | One specification per task (the "description.md" role) | Before a task starts |
| [traceability.md](./traceability.md) | Requirement → code → test → status | After each task |
| [ai-workflow.md](./ai-workflow.md) | How we work with AI tools, with ready prompts | Workflow changes |
| [wireframes/](./wireframes/README.md) | Low-fidelity layouts of the main pages | A page layout changes |

> **AGENTS.md location:** all docs live in `docs/` by project decision (D-01 in [decisions.md](./decisions.md)). Coding agents such as Codex load `AGENTS.md` automatically only from the repository root down to the folder they work in, so they will **not** find `docs/AGENTS.md` on their own. Every agent prompt must start with "Read `marketpulse/docs/AGENTS.md` first" (the prompts in [ai-workflow.md](./ai-workflow.md) already do).

## 15. Current status

| Done | Pending |
|---|---|
| Requirements analysis | Task 13 — deploy and demo |
| Architecture document | Task 14 — optional AI extensions |
| Implementation plan | |
| Task specifications, traceability matrix, AI workflow docs | |
| Task 00 — decisions approved, wireframes, apps scaffolded | |
| Task 01 — backend foundation (config, errors, validation, health check, tests) | |
| Task 02 — nine data models with indexes, demo seed data | |
| Task 03 — auth (register, login, me, change password), role checks, data scope, user management API, Postman collection | |
| Task 04 — React app shell, role-aware navigation, UI kit, Login/Register/Profile/Users pages | |
| Task 05 — companies API (CRUD, archive, prefix search, filters, sorts, pagination, scoped filter values) and Companies / Company Details pages | |
| Task 06 — contacts and leads API (scoped CRUD, assignment rules, notes, conversion date) and Contacts / Leads / Lead Details pages with Company Details tabs | |
| Task 07 — demo website and tracker, tracking API (site key, duplicate protection, repeat visits, identify back-fill, enquiry → contact + lead, Prospect for unknown domains) and the company activity timeline | |
| Task 08 — intent scoring engine (once per session per event type, cap 100, idempotent recalculation on every event and in the seed) and the Intent breakdown tab | |
| Task 09 — campaigns API (CRUD, creator-or-Admin edits, audience matching, accounts, analytics with date window and weekly trend) and Campaigns / Campaign Details pages | |
| Task 10 — tasks API (scoped views, assignment rules, links), notification service with the five triggers, Socket.IO delivery, reminder job (due soon, overdue) and Tasks / Notifications pages, notification bell, "Add follow-up task" | |
| Task 11 — analytics API (`GET /api/analytics/dashboard`: metrics and chart series per role from aggregation pipelines) and Dashboard page (KPI cards, Recharts bar and line charts with table views, refresh after changes) | |
| Task 12 — security review and tests, error messages and modal focus trap, 375 px and keyboard checks, `api.md`, complete Postman collection | |

Progress is tracked in [traceability.md](./traceability.md) and [project-context.md](./project-context.md).
