# MarketPulse — Architecture

> **Status:** Living document · v1.0 (Task 12 done: every built part reviewed and Approved) · Last updated 2026-12-10
>
> This is the technical reference for MarketPulse. It was written before any code existed and has
> been kept in step with the build. Every section separates what the project specification
> **requires** from what this document chose. Only the optional AI endpoints (Task 14) are still
> **Proposed**. The endpoint-by-endpoint reference with examples is [api.md](./api.md).
>
> Labels used throughout:
> - **[Spec]** — required by the MarketPulse project specification.
> - **[Proposed]** — an architectural choice made in this document, awaiting approval.
> - **[Assumption]** — a working assumption that must be confirmed.
> - **[Optional]** — part of the spec's optional "Advanced Features" (Section 12); not in core scope.

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [Folder Structure](#2-folder-structure)
3. [Component Responsibilities](#3-component-responsibilities)
4. [Database Architecture](#4-database-architecture)
5. [API Architecture](#5-api-architecture)
6. [Architectural Decisions (ADR)](#6-architectural-decisions-adr)
7. [Security and Scalability](#7-security-and-scalability)
8. [Architecture Consistency Rules](#8-architecture-consistency-rules)
9. [Technical Constraints and Assumptions](#9-technical-constraints-and-assumptions)

---

## 1. High-Level Architecture

MarketPulse is a B2B sales and marketing intelligence platform made of **three deployable parts** and **one database**:

| Part | What it is | Who uses it |
|---|---|---|
| `client/` | React single-page application (the MarketPulse product) | Admins, Sales Managers, Sales Reps, Marketing Managers |
| `server/` | Node.js + Express REST API, Socket.IO server, scheduled jobs | The client and the demo site |
| `demo-site/` | Static website of a fictional ERP vendor, with a tracking script | Simulated prospects (visitors) |
| MongoDB | Single database holding all collections | The server only |

### 1.1 System diagram

```mermaid
flowchart LR
    subgraph Browsers
        SPA["MarketPulse SPA<br/>React + Vite"]
        DEMO["Demo ERP website<br/>static HTML + tracker.js"]
    end

    subgraph Node["server/ — one Node.js process"]
        API["Express REST API<br/>/api/*"]
        MW["Middleware<br/>auth · RBAC · validation · errors"]
        SVC["Services<br/>business logic"]
        WS["Socket.IO<br/>per-user rooms"]
        JOBS["Scheduled jobs<br/>node-cron"]
    end

    DB[("MongoDB<br/>Atlas")]
    LLM["LLM API<br/>optional extension"]

    SPA -->|"HTTPS JSON + JWT"| API
    SPA <-->|"WebSocket, JWT handshake"| WS
    DEMO -->|"POST /api/activities + site key"| API
    API --> MW --> SVC
    JOBS --> SVC
    SVC -->|Mongoose| DB
    SVC -->|"emit notification"| WS
    SVC -.->|optional| LLM
```

### 1.2 Frontend (`client/`) — responsibilities

- Render all application pages listed in Spec §7 (Login, Register, Dashboard, Companies, Company Details, Contacts, Leads, Campaigns, Campaign Details, Tasks, Notifications, User Management, Profile).
- Hold the authenticated session (JWT + current user) and hide/disable UI the user's role cannot use. **This is convenience only** — the server enforces every permission.
- Fetch and cache server data, show loading / error / empty states, and display success and failure messages.
- Validate forms before submit (fast feedback); the server re-validates everything.
- Maintain one Socket.IO connection to receive real-time notifications.
- Contain **no business rules** that decide data (scores, permissions, analytics numbers).

### 1.3 Backend (`server/`) — responsibilities

- Expose a REST API under `/api`.
- Authenticate users (JWT), hash passwords (bcrypt), and authorize by role and data ownership.
- Own all business logic: intent scoring, duplicate-event protection, campaign audience matching, lead lifecycle, analytics aggregation, notification generation.
- Accept tracking events from the demo site.
- Push notifications in real time over Socket.IO and persist them in MongoDB.
- Run scheduled jobs (task due-soon reminders, overdue marking).
- Centralize validation, error handling, and HTTP status codes.

### 1.4 Database — responsibilities

- MongoDB stores the nine collections required by Spec §8: `users`, `companies`, `contacts`, `leads`, `activities`, `campaigns`, `campaignaccounts`, `tasks`, `notifications`.
- Only the server talks to the database, always through Mongoose models.
- Analytics use MongoDB aggregation pipelines (Spec §7, Module 7).

### 1.5 Communication between components

| From → To | Protocol | Format | Authentication |
|---|---|---|---|
| SPA → API | HTTPS REST | JSON | `Authorization: Bearer <JWT>` |
| SPA ↔ Socket.IO | WebSocket (Socket.IO) | JSON events | JWT sent in the handshake `auth` payload |
| Demo site → API | HTTPS REST (`POST /api/activities`) | JSON | Public site key header + CORS allowlist + rate limit |
| API → MongoDB | MongoDB driver via Mongoose | BSON | Connection string from environment variable |
| API → LLM API | HTTPS | JSON | Server-side API key (env var) — **[Optional]** |

### 1.6 API request flow (inside the server)

```
Request
  → helmet / cors / json body parser / rate limiter
  → router (routes/*.routes.js)
  → authenticate        (verifies JWT, loads user, rejects inactive users)
  → authorize(roles)    (role check)
  → validate(schema)    (body / params / query)
  → controller          (reads req, calls service, sends response)
  → service             (business rules + data-access scoping)
  → Mongoose model      (MongoDB)
  ← response envelope   { success, data, meta }
  ← errorHandler        (any thrown error → { success:false, error })
```

### 1.7 Authentication and authorization flow

```mermaid
sequenceDiagram
    participant U as User (SPA)
    participant A as Express API
    participant D as MongoDB

    U->>A: POST /api/auth/login {email, password}
    A->>D: find user by email (password selected explicitly)
    A->>A: bcrypt.compare(password, hash)
    A-->>U: 200 { token, user } — or 401 "Invalid email or password"
    Note over U: token kept by AuthContext and attached by the Axios interceptor

    U->>A: GET /api/companies (Authorization: Bearer token)
    A->>A: verify JWT signature + expiry
    A->>D: load user (role, isActive, tokenVersion)
    A->>A: authorize(role) and build data scope for this user
    A->>D: query with scope filter
    A-->>U: 200 { data, meta } — or 401 / 403
```

Key rules:
- **Authentication** = valid, unexpired JWT whose `tokenVersion` matches the user record (changing a password increments `tokenVersion`, which invalidates older tokens).
- **Authorization** has two layers:
  1. **Role check** — may this role call this endpoint at all? (`authorize` middleware)
  2. **Data scope** — which records may this user see or change? (service-level scope helper, e.g. a Sales Rep only sees companies and leads assigned to them).
- The frontend mirrors these rules with `ProtectedRoute` and `RoleRoute` purely for navigation.

### 1.8 Core data flow — activity tracking to notification

This is the central business flow of the product (Spec Modules 4, 5, 8).

```mermaid
sequenceDiagram
    participant V as Visitor (demo site)
    participant T as tracker.js
    participant A as API (activity.service)
    participant S as intentScoring.service
    participant N as notification.service
    participant D as MongoDB
    participant R as Sales Rep (SPA)

    V->>T: opens pricing page
    T->>A: POST /api/activities {eventId, eventType, page, visitorId, sessionId}
    A->>D: insert Activity (unique eventId)
    alt duplicate eventId
        A-->>T: 200 { duplicate: true } — nothing re-scored
    else new event
        A->>A: resolve company (visitor identity → company)
        A->>A: derive repeat_visit if this is a new session of a known visitor
        A->>S: recalculate(companyId)
        S->>D: aggregate company activities → score, level, breakdown
        S->>D: update Company.intentScore / intentLevel / intentBreakdown
        opt level changed to High
            S->>N: notify(high_intent_company)
            N->>D: insert Notification
            N-->>R: socket emit "notification:new"
        end
        A-->>T: 201 Created
    end
```

### 1.9 External services and integrations

| Service | Purpose | Status |
|---|---|---|
| MongoDB Atlas (or local MongoDB) | Primary database | [Spec] |
| Hosting for client, server, demo site | Deployment (Spec Milestone 7) | Approach approved (ADR-14); providers open — Q-03 in decisions.md |
| LLM provider API | AI summary / assistant / NL search / campaign generator | **[Optional]**, provider not chosen |
| Email / ad platforms | Campaign delivery | **Out of scope** (Spec Module 6 says not mandatory) |

---

## 2. Folder Structure

The repository is a single Git repo with three independent apps. There is **no shared code package** between client and server — enum values (roles, statuses) are duplicated deliberately in one constants file on each side (see Rule R9).

```
(repository root)
├── client/                          # React SPA (Vite)
│   ├── public/
│   ├── src/
│   │   ├── main.jsx                 # React root: providers (QueryClient, Auth, Socket, Toast) + router
│   │   ├── App.jsx                  # Top-level route tree
│   │   ├── routes/
│   │   │   ├── ProtectedRoute.jsx   # Redirects to /login when not authenticated
│   │   │   ├── GuestRoute.jsx       # Login/Register: sends a logged-in user on to where they were going
│   │   │   └── RoleRoute.jsx        # Blocks pages the current role cannot open
│   │   ├── layouts/
│   │   │   ├── AppLayout.jsx        # Sidebar (role-aware nav), top bar, notification bell
│   │   │   └── AuthLayout.jsx       # Login / Register shell
│   │   ├── pages/                   # One folder per route; pages compose feature components
│   │   │   ├── auth/                # LoginPage, RegisterPage
│   │   │   ├── dashboard/
│   │   │   ├── companies/           # CompaniesPage, CompanyDetailsPage
│   │   │   ├── contacts/
│   │   │   ├── leads/
│   │   │   ├── campaigns/           # CampaignsPage, CampaignDetailsPage
│   │   │   ├── tasks/
│   │   │   ├── notifications/
│   │   │   ├── users/               # Admin user management
│   │   │   ├── profile/
│   │   │   └── NotFoundPage.jsx
│   │   ├── features/                # Module-specific code, one folder per backend module
│   │   │   ├── companies/
│   │   │   │   ├── companies.api.js     # Axios calls for /api/companies
│   │   │   │   ├── companies.hooks.js   # TanStack Query hooks (useCompanies, useCreateCompany…)
│   │   │   │   └── components/          # CompanyForm, CompanyFilters, IntentBreakdown, ActivityTimeline
│   │   │   ├── auth/  contacts/  leads/  activities/  campaigns/
│   │   │   └── tasks/  notifications/  users/  analytics/
│   │   ├── components/              # Reusable, module-agnostic UI
│   │   │   ├── ui/                  # Button, Input, Select, Modal, ConfirmDialog, Badge, Spinner,
│   │   │   │                        # EmptyState, ErrorState, Toast
│   │   │   ├── data/                # DataTable, Pagination, SearchInput, SortHeader
│   │   │   └── charts/              # Recharts wrappers: ChartCard, BarChartCard, LineChartCard, StatCard
│   │   ├── context/
│   │   │   ├── contexts.js          # Context objects (kept apart so provider files export only components)
│   │   │   ├── AuthContext.jsx      # token, current user, login(), logout()
│   │   │   ├── SocketContext.jsx    # single Socket.IO connection, live notification events
│   │   │   └── ToastContext.jsx     # success / error messages
│   │   ├── hooks/                   # Generic hooks: useAuth, useDebounce, useQueryParams
│   │   ├── lib/
│   │   │   ├── apiClient.js         # Axios instance: base URL, auth header, 401 handling, error normalizing
│   │   │   ├── queryClient.js       # TanStack Query defaults
│   │   │   ├── tokenStorage.js      # JWT in localStorage (ADR-07)
│   │   │   ├── formErrors.js        # Server field errors → React Hook Form
│   │   │   └── socket.js            # Socket.IO client factory
│   │   ├── constants/               # roles.js, navigation.js (page access per role), statuses.js, intent.js
│   │   ├── utils/                   # formatters (currency, dates), permissions helpers
│   │   └── styles/index.css         # Tailwind entry
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                          # Express API + Socket.IO + jobs
│   ├── src/
│   │   ├── server.js                # Entry: connect DB → create HTTP server → attach Socket.IO → start jobs → listen
│   │   ├── app.js                   # Express app: security middleware, routes, 404, error handler (no listen)
│   │   ├── config/
│   │   │   ├── env.js               # Loads and validates environment variables at startup
│   │   │   └── db.js                # Mongoose connection
│   │   ├── models/                  # One Mongoose schema per collection (9 files)
│   │   ├── routes/
│   │   │   ├── index.js             # Mounts all module routers under /api
│   │   │   └── <module>.routes.js   # Path + middleware chain → controller; no logic
│   │   ├── controllers/             # <module>.controller.js: parse req → call service → send response
│   │   ├── services/                # Business logic (see §3.2); the only layer that uses models
│   │   ├── validators/              # <module>.validator.js: Zod schemas for body / params / query
│   │   ├── middleware/
│   │   │   ├── authenticate.js      # JWT verification, loads req.user
│   │   │   ├── authorize.js         # authorize(...roles)
│   │   │   ├── validate.js          # validate({ body, params, query })
│   │   │   ├── trackingKey.js       # Verifies demo-site key on public tracking route
│   │   │   ├── rateLimiters.js      # Login and tracking limits
│   │   │   ├── notFound.js
│   │   │   └── errorHandler.js      # Single place that turns errors into JSON responses
│   │   ├── sockets/
│   │   │   └── index.js             # Socket.IO init, JWT handshake auth, join room "user:<id>"
│   │   ├── jobs/
│   │   │   └── taskReminders.job.js # Due-soon notifications + overdue marking
│   │   ├── utils/
│   │   │   ├── ApiError.js          # Error class with HTTP status + code
│   │   │   ├── apiResponse.js       # Success envelope helpers
│   │   │   ├── pagination.js        # page/limit/sort parsing → skip/limit
│   │   │   ├── constants.js         # Roles, statuses, event types, score weights (single source)
│   │   │   └── logger.js            # The only module that writes to the console (silent in tests)
│   │   └── seed/
│   │       └── seed.js              # Creates first Admin + demo data (companies, contacts, leads)
│   ├── tests/
│   │   ├── setup/env.js             # Fixed fake env values for every test file (Jest setupFiles)
│   │   ├── helpers/db.js            # useTestDatabase(): in-memory MongoDB per integration file
│   │   ├── unit/                    # Services: scoring, audience matching, scope helpers
│   │   └── integration/             # Supertest against app.js with an in-memory MongoDB
│   ├── .env.example
│   └── package.json
│
├── demo-site/                       # Fictional ERP vendor website (Spec Module 4)
│   ├── index.html                   # Homepage
│   ├── product.html
│   ├── pricing.html
│   ├── about.html
│   ├── contact.html                 # Enquiry form
│   ├── assets/brochure.pdf          # Brochure download
│   ├── css/
│   └── js/
│       ├── config.js                # API URL + public site key (no secrets)
│       └── tracker.js               # visitorId / sessionId, event sending, identity form
│
├── docs/                            # ALL project documentation lives here (decision D-01)
│   ├── README.md                    # Overview, setup, env vars, scripts, screenshots, deployed URLs
│   ├── AGENTS.md                    # Rules for AI coding agents (not auto-loaded from docs/; see D-01)
│   ├── project-context.md           # Context for AI assistants + current-status summary
│   ├── architecture.md              # This document
│   ├── decisions.md                 # Status of every decision, open questions, assumptions
│   ├── implementation.md            # Phase-by-phase build plan
│   ├── traceability.md              # Requirement → implementation → test → status
│   ├── ai-workflow.md               # AI-assisted workflow and ready prompts
│   ├── tasks/                       # One specification per task (task-00 … task-14, _template)
│   ├── api.md                       # Endpoint reference with request/response examples (Deliverable 4, Task 12)
│   ├── postman/                     # Postman collection + environment (Deliverable 5, Task 12)
│   ├── wireframes/                  # Milestone 1 UI wireframes (Task 00)
│   └── screenshots/                 # Used by README (Task 13)
│
├── .prettierrc.json                 # Shared formatting rules for client and server
├── .prettierignore
└── .gitignore                       # Must ignore .env files and node_modules
```

**Why this shape (and not a generic MERN template):**
- `demo-site/` is a first-class app because Spec Module 4 needs a separate website that generates tracking events; keeping it static makes the tracking contract explicit (it can only talk to the API the way a real embedded script would).
- `server/src/services/` is where the product's real value lives (scoring, scoping, analytics). Routes and controllers are kept thin so this logic is testable in isolation.
- `client/src/features/` groups each module's API calls, query hooks, and module-specific components together, so a change to "leads" touches one folder. `pages/` only composes them.
- `server/src/jobs/` exists because "task approaching due date" and "overdue" (Spec Module 8) are time-based, not request-based.
- `app.js` / `server.js` are split so integration tests can import the Express app without opening a port.

---

## 3. Component Responsibilities

### 3.1 Backend modules

| Module | Spec | Route prefix | Owns |
|---|---|---|---|
| Auth | Module 1 | `/api/auth` | Register, login, current user, password change, JWT issuing |
| Users | Module 1, §5 | `/api/users` | Admin user CRUD, role assignment, profile update, sales team (manager ↔ reps) |
| Companies | Module 2 | `/api/companies` | Company CRUD, archive, search / filter / sort / pagination, assignment to reps |
| Contacts | Module 3 | `/api/contacts` | Contact CRUD, contacts by company, search |
| Leads | Module 3 | `/api/leads` | Lead CRUD, assignment, status pipeline, notes, follow-up date, conversion |
| Activities | Module 4 | `/api/activities` | Tracking ingestion, visitor → company resolution, duplicate protection, company timeline |
| Intent scoring | Module 5 | *(internal service, no route)* | Score calculation, normalization, classification, breakdown |
| Campaigns | Module 6 | `/api/campaigns` | Campaign CRUD, target criteria, audience matching, campaign accounts, campaign analytics |
| Analytics | Module 7 | `/api/analytics` | Dashboard metrics and chart data via aggregation pipelines |
| Tasks | Module 8 | `/api/tasks` | Task CRUD, assignment, status, pending / overdue views |
| Notifications | Module 8 | `/api/notifications` | Notification records, read state, real-time delivery |

### 3.2 Who owns which business logic

| Business rule | Owner (server) | Called by |
|---|---|---|
| Password hashing, JWT issue/verify | `auth.service.js`, `authenticate.js` | Auth controller, all protected routes |
| "Which records can this user see?" | `accessScope.service.js` | Every list/detail service + analytics |
| Visitor → company resolution | `activity.service.js` | `POST /api/activities` |
| Duplicate event protection | `Activity` unique index on `eventId` + `activity.service.js` | Ingestion |
| Repeat-visit detection | `activity.service.js` (server-derived, never trusted from client) | Ingestion |
| Score, level, breakdown | `intentScoring.service.js` | Activity service, seed script |
| Lead creation from enquiry | `lead.service.js` | Activity service (contact-form event) |
| Lead status transitions + `convertedAt` | `lead.service.js` | Leads controller |
| Campaign audience matching | `campaignTargeting.service.js` | Campaigns controller |
| Campaign metrics + target reached | `campaignAnalytics.service.js` | Campaign details, lead service (after conversion) |
| Dashboard metrics and charts | `analytics.service.js` | Analytics controller |
| Create + emit notifications | `notification.service.js` | Scoring, lead, task job, campaign analytics |
| Due-soon / overdue | `jobs/taskReminders.job.js` → `task.service.js` | node-cron schedule |

**Rule:** a service may call other services; controllers never call models directly; models contain schema, indexes, and small instance helpers only (e.g. `user.comparePassword`) — no cross-collection logic.

### 3.3 Intent scoring engine (Spec Module 5)

Scoring weights **[Spec]**:

| Event type (`eventType`) | Points |
|---|---|
| `homepage_visit` | 5 |
| `product_page_visit` | 10 |
| `pricing_page_visit` | 20 |
| `brochure_download` | 15 |
| `contact_form_submission` | 30 |
| `repeat_visit` | 10 |

Classification **[Spec]**: 0–39 Low · 40–69 Medium · 70–100 High.

Calculation method **[Approved — Task 08]**:
1. Each scoring event type counts **once per session** (refreshing the pricing page ten times in one session is still +20). This makes the Spec example (one session with five events = 80) hold exactly and stops page-refresh inflation.
2. Points from all sessions are summed and **capped at 100** (normalization required by Spec).
3. The score is **recalculated from stored activities** with an aggregation pipeline, not incremented. Recalculation is idempotent: re-processing the same data always gives the same score, so a retried request can never double-count.
4. Result is written to `Company.intentScore`, `Company.intentLevel`, `Company.intentBreakdown` (per event type `{ count, weight, points }`, where `count` is the number of sessions; used by the Company Details Intent breakdown tab), and `Company.lastActivityAt` (the latest event of any type, `page_view` included). The write is skipped when the stored `lastActivityAt` is newer than the snapshot the result came from, so two events arriving together can never leave the older result behind. `recalculate` returns `{ previousLevel, score, level, raw, breakdown, lastActivityAt, updated }`; `previousLevel` is for Task 10. The seed scores every company through the same engine (`recalculateAll`).
5. If `intentLevel` changes to `High`, a `high_intent_company` notification is generated.

Duplicate protection has two layers: (a) `tracker.js` generates a UUID `eventId` per event and the `activities.eventId` unique index rejects re-sent events; (b) the per-session counting above means even distinct-but-redundant events do not inflate the score.

**[Optional]** Advanced scoring (Spec §12.4 — recency decay, frequency, company size) would replace only `intentScoring.service.js`; nothing else changes.

### 3.4 Visitor identity on the demo site (Spec Module 4)

The spec explicitly allows simulated identities. Approach **[Approved — Task 07]**:
- `tracker.js` creates a `visitorId` (localStorage) and a `sessionId` (sessionStorage, new after 30 minutes of inactivity).
- A visitor becomes linked to a company when they (a) submit the contact form with a work email, or (b) use a small "Simulate visitor as company" form on the demo site that takes a company website domain.
- The server resolves the domain to `Company.domain`. Earlier anonymous activities with the same `visitorId` are back-filled with the `companyId`, then the score is recalculated.
- Activities whose domain matches no company are stored with `company: null` and do not affect any score.
- *Task 07:* after identify, the tracker also sends the identified `domain` with every event. The server resolves an event's company in this order: contact-form work-email domain (an unknown one creates a Prospect — Q-04; free-mail domains are skipped) → `domain` → the visitor's most recent attributed activity.

### 3.5 Lead creation from an enquiry

A `contact_form_submission` event:
1. Records the activity (scored +30).
2. Finds or creates a `Contact` by email under the resolved company.
3. Creates a `Lead` with `source: "website_enquiry"`, `status: "New"`, assigned to the company's assigned rep if there is one (otherwise unassigned).
4. Notifies the assignee (`lead_assigned`) or, if unassigned, all Sales Managers.

### 3.6 Roles and permissions

Four roles **[Spec §5]**: `admin`, `sales_manager`, `sales_rep`, `marketing_manager`.

Permission matrix **[Approved — derived from Spec §5; enforced in Tasks 03–11, reviewed in Task 12]**:

| Capability | Admin | Sales Manager | Sales Rep | Marketing Manager |
|---|---|---|---|---|
| Manage users and roles | ✅ | — | — | — |
| View companies | All | All | Assigned only | All (read) |
| Create / edit companies, assign to reps | ✅ | ✅ | — | — |
| Archive companies | ✅ | — | — | — |
| Contacts | All | All | Of assigned companies | Read |
| View leads | All | Own team + unassigned | Assigned only | — |
| Create / assign leads | ✅ | ✅ (to own team) | Create for assigned companies | — |
| Update lead status, add notes | ✅ | ✅ | Assigned leads | — |
| Company activity timeline | All | All | Assigned companies | All |
| Campaigns | All | Read | — | Create / edit / archive |
| Tasks | All | Create and assign to own team | Own tasks | Own tasks |
| Dashboard | Global | Team sales metrics | Personal metrics | Marketing metrics |
| Notifications | Own | Own | Own | Own |

"Team" = users whose `manager` field points to the Sales Manager **[Assumption]**.

### 3.7 Frontend organization

| Concern | Where | Notes |
|---|---|---|
| HTTP requests | `features/<module>/<module>.api.js` via `lib/apiClient.js` | Components never call Axios directly |
| Server state (lists, details, caching, refetch) | `features/<module>/<module>.hooks.js` (TanStack Query) | Mutations invalidate related queries so lists and dashboard update |
| Auth state | `context/AuthContext.jsx` | Only global client state besides socket and toasts |
| Real-time notifications | `context/SocketContext.jsx` | On `notification:new`: show toast, bump unread count, invalidate notification query |
| Filters, search, page, sort | URL query string (`useQueryParams`) | Shareable URLs; back button works; search is debounced (`useDebounce`, ~400 ms) |
| Forms | Feature components + React Hook Form | Inline validation messages; server errors mapped back to fields |
| Reusable UI | `components/ui`, `components/data`, `components/charts` | No module-specific logic inside |
| Role-aware navigation | `layouts/AppLayout.jsx`, `routes/RoleRoute.jsx`, `constants/roles.js`, `constants/navigation.js` | One `PAGE_ACCESS` map drives both the sidebar and `RoleRoute`, so they cannot disagree |

---

## 4. Database Architecture

### 4.1 Technology

- **MongoDB** (Atlas for deployment, local or Atlas for development) **[Spec]**.
- **Mongoose** ODM for schemas, validation, references, and indexes **[Spec]**.
- All schemas use `timestamps: true` (`createdAt`, `updatedAt`) **[Spec]**.
- Primary key: MongoDB `_id` (ObjectId) on every collection. "Foreign keys" are ObjectId references (`ref`) resolved with `populate` for detail views or `$lookup` in aggregations.

### 4.2 Entity-relationship diagram

```mermaid
erDiagram
    USER ||--o{ USER : "manages (manager)"
    USER |o--o{ COMPANY : "assigned to"
    USER |o--o{ LEAD : "assigned to"
    USER ||--o{ CAMPAIGN : "creates"
    USER ||--o{ TASK : "assigned to"
    USER ||--o{ NOTIFICATION : "receives"
    COMPANY ||--o{ CONTACT : "has"
    COMPANY ||--o{ LEAD : "has"
    COMPANY |o--o{ ACTIVITY : "generates"
    CONTACT |o--o{ LEAD : "primary contact"
    CAMPAIGN ||--o{ CAMPAIGN_ACCOUNT : "targets"
    COMPANY ||--o{ CAMPAIGN_ACCOUNT : "targeted by"
    COMPANY |o--o{ TASK : "related to"
    LEAD |o--o{ TASK : "related to"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash, select false"
        string phone
        string role "admin | sales_manager | sales_rep | marketing_manager"
        ObjectId manager FK "sales_rep only"
        boolean isActive
        number tokenVersion
    }
    COMPANY {
        ObjectId _id PK
        string name
        string website
        string domain UK "normalized from website"
        string industry
        string location
        number employeeCount
        number annualRevenue
        string size "Small | Medium | Large"
        string status "Prospect | Customer | Inactive"
        number intentScore "0-100"
        string intentLevel "Low | Medium | High"
        object intentBreakdown
        ObjectId assignedTo FK
        date lastActivityAt
        boolean isArchived
    }
    CONTACT {
        ObjectId _id PK
        string firstName
        string lastName
        string email
        string phone
        string designation
        ObjectId company FK
    }
    LEAD {
        ObjectId _id PK
        string title
        ObjectId company FK
        ObjectId contact FK
        ObjectId assignedTo FK
        string status "New ... Converted | Lost"
        number estimatedValue
        string source "manual | website_enquiry"
        array notes "embedded: text, author, createdAt"
        date nextFollowUpAt
        date convertedAt
    }
    ACTIVITY {
        ObjectId _id PK
        string eventId UK "client UUID"
        ObjectId company FK "null until identified"
        string visitorId
        string sessionId
        string eventType
        string page
        object metadata
        date occurredAt
    }
    CAMPAIGN {
        ObjectId _id PK
        string name
        string description
        array targetIndustries
        array targetLocations
        array targetSizes
        number minIntentScore
        date startDate
        date endDate
        string status "Draft | Active | Completed"
        number targetConversions
        ObjectId createdBy FK
        boolean isArchived
    }
    CAMPAIGN_ACCOUNT {
        ObjectId _id PK
        ObjectId campaign FK
        ObjectId company FK
        ObjectId addedBy FK
    }
    TASK {
        ObjectId _id PK
        string title
        string description
        ObjectId assignedTo FK
        ObjectId createdBy FK
        ObjectId company FK
        ObjectId lead FK
        date dueDate
        string status "Pending | In Progress | Completed | Overdue"
        date completedAt
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId recipient FK
        string type
        string title
        string message
        string entityType
        ObjectId entityId
        boolean read
        date readAt
        string dedupeKey UK "sparse"
    }
```

### 4.3 Collection notes

| Collection | Important design points |
|---|---|
| `users` | `password` has `select: false` and is stripped in `toJSON`. `manager` links a Sales Rep to their Sales Manager (defines "team"). Deactivate (`isActive: false`) instead of hard-deleting users that own records. |
| `companies` | All Spec §6 Module 2 fields. `domain` is derived from `website` and used for visitor identification. `size` is derived from `employeeCount` on save (Small < 50, Medium 50–249, Large ≥ 250) **[Assumption]** so the two never disagree. `intentScore` / `intentLevel` / `intentBreakdown` are a **cached result** of the activities collection, stored so lists can sort and filter by them with an index. "Delete" = archive (`isArchived: true`). |
| `contacts` | Spec Module 3 fields. Unique compound index on `(company, email)` prevents duplicate people per company. |
| `leads` | Seven statuses **[Spec]**: New, Contacted, Qualified, Proposal, Negotiation, Converted, Lost. `estimatedValue` is required to compute the dashboard "Revenue Pipeline" (Spec Module 7). Notes are **embedded** (bounded, always read with the lead). `convertedAt` is set when status becomes Converted and drives conversion metrics. |
| `activities` | Append-only event log. `eventId` unique index = duplicate protection. Event types match Spec Module 4. `repeat_visit` is created by the server, not the client. |
| `campaigns` | Spec Module 6 fields. Target criteria are arrays so one campaign can target e.g. Medium **and** Large companies (as in the spec example). `targetConversions` gives "campaign reaches its target" (Spec Module 8) a concrete meaning: the number of converted leads aimed for (Q-05, approved in Task 09). `startDate` / `endDate` are calendar days stored as UTC midnight; the end date counts as a whole day. Only the creator or an Admin may change a campaign or its accounts. |
| `campaignaccounts` | Join collection between campaigns and companies **[Spec]**. Unique compound index `(campaign, company)`. A separate collection (not an array on Campaign) because the audience can be large and is queried from both sides. |
| `tasks` | Spec Module 8 statuses. `Overdue` is set by the scheduled job (every 15 minutes and at startup) when `dueDate < now` and status is not Completed; users cannot set it. The Pending and Overdue views also use the due date, so a task shows as overdue before the job marks it. |
| `notifications` | Persisted history **[Spec]**. `entityType` + `entityId` let the UI link to the related company/lead/task/campaign. `dedupeKey` (e.g. `task:<id>:due-soon:<dueDate>:<userId>`) stops the job or retries from sending the same notification twice. |

### 4.4 Indexes **[Approved — Task 02]**

| Collection | Index | Serves |
|---|---|---|
| users | `{ email: 1 }` unique | Login |
| companies | `{ domain: 1 }` unique | Visitor identification |
| companies | `{ isArchived: 1, name: 1 }` | Prefix search by name (Q-07), sort by name |
| companies | `{ isArchived: 1, intentScore: -1 }` | Default list + sort by intent |
| companies | `{ isArchived: 1, annualRevenue: -1 }` | Sort by revenue |
| companies | `{ industry: 1, location: 1, size: 1, status: 1 }` | Filters + campaign audience matching |
| companies | `{ assignedTo: 1 }` | Sales Rep scope |
| contacts | `{ company: 1, email: 1 }` unique | Contacts by company, dedupe |
| leads | `{ assignedTo: 1, status: 1 }` | Rep lead list, pipeline |
| leads | `{ company: 1 }` | Company details |
| leads | `{ createdAt: -1 }` | Monthly lead generation chart |
| activities | `{ eventId: 1 }` unique | Duplicate protection |
| activities | `{ company: 1, occurredAt: -1 }` | Activity timeline, scoring aggregation |
| activities | `{ visitorId: 1 }` | Back-filling identity |
| campaignaccounts | `{ campaign: 1, company: 1 }` unique | Campaign audience |
| tasks | `{ assignedTo: 1, status: 1, dueDate: 1 }` | Pending / overdue lists, reminder job |
| notifications | `{ recipient: 1, read: 1, createdAt: -1 }` | Notification list, unread count |
| notifications | `{ dedupeKey: 1 }` unique, sparse | Duplicate notification protection |

### 4.5 Data access strategy

- **Only services use models.** Controllers and routes never import a model.
- **Every query is scoped.** List, detail, update, and analytics services start from `accessScope.service.js`, which returns the base filter for the current user (e.g. `{ assignedTo: user._id }` for a Sales Rep). A record outside the scope returns **404**, not 403, so its existence is not revealed.
- **Server-side pagination** with `page` and `limit` (default 20, max 100) for every list (Spec §11).
- **Projection** — list endpoints return only the columns the table shows; details use `populate` with selected fields.
- **`.lean()`** for read-only queries (lists, analytics) to avoid Mongoose document overhead.
- **Aggregation pipelines** for intent scoring and every dashboard / campaign metric (Spec Module 7).
- **Transactions are not required** in the core flows: each write touches one document or is safely recomputable (intent score). If a later flow needs multi-document atomicity, MongoDB Atlas replica sets support transactions.

---

## 5. API Architecture

### 5.1 Strategy

- REST over HTTPS, JSON bodies, all routes under `/api` **[Spec]**.
- Resources are plural nouns; actions on a resource that are not plain CRUD use a sub-path (e.g. `/api/leads/:id/notes`).
- Lists accept a common query contract: `page`, `limit`, `sort` (e.g. `-intentScore`), `search`, plus module filters.
- Real-time events go over Socket.IO, never polling.

### 5.2 Response envelope **[Approved — Task 01]**

Success:
```json
{
  "success": true,
  "data": { },
  "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 }
}
```
`meta` is present on paginated lists only.

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "email", "message": "Invalid email" }]
  }
}
```

### 5.3 Status codes

| Code | When |
|---|---|
| 200 | Successful read / update |
| 201 | Resource created |
| 400 | Validation failed, malformed ObjectId |
| 401 | Missing, invalid, or expired token; wrong login credentials |
| 403 | Authenticated but role not allowed |
| 404 | Record missing **or** outside the user's data scope |
| 409 | Conflict (duplicate email, duplicate contact, duplicate campaign account) |
| 429 | Rate limit exceeded |
| 500 | Unexpected error (generic message only; details logged on the server) |

### 5.4 Endpoints

**Status column:** **Spec** = listed in Spec §9 · **Proposed** = needed to satisfy a spec feature but not listed in Spec §9; awaiting approval · **Approved** = a Proposed endpoint accepted when implemented · *(Task NN)* = implemented and tested in that task.
Roles: A = Admin, SM = Sales Manager, SR = Sales Rep, MM = Marketing Manager, All = any authenticated user.

#### Auth
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| POST | `/api/auth/register` | Register user | Public | Spec *(Task 03)* |
| POST | `/api/auth/login` | Login, returns JWT | Public (rate limited) | Spec *(Task 03)* |
| GET | `/api/auth/me` | Current user (restore session on reload) | All | Approved *(Task 03)* |
| PUT | `/api/auth/password` | Change password | All | Approved *(Task 03)* |

Logout is client-side (discard token) because JWTs are stateless; no endpoint is required.

#### Users
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/users` | List users (SM gets own team for assignment) | A, SM | Spec *(Task 03)* |
| POST | `/api/users` | Create user with role | A | Approved *(Task 03)* |
| GET | `/api/users/:id` | User details | A | Approved *(Task 03)* |
| PUT | `/api/users/:id` | Update user, role, manager, active flag | A | Approved *(Task 03)* |
| DELETE | `/api/users/:id` | Deactivate user | A | Approved *(Task 03)* |
| PUT | `/api/users/me` | Update own profile | All | Approved *(Task 03)* |

#### Companies
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/companies` | List with `search` (case-insensitive name prefix), `industry`, `location`, `size`, `status`, `intentLevel`, `assignedTo`, `sort` (`intentScore`, `annualRevenue`, `name`, `createdAt`, `-` for descending), `page`, `limit` | All (scoped) | Spec *(Task 05)* |
| GET | `/api/companies/filters` | Distinct `industries` and `locations` of the companies the user can see (filter dropdowns, Q-09) | All (scoped) | Approved *(Task 05)* |
| POST | `/api/companies` | Create company; duplicate domain → 409; `assignedTo` must be an active Sales Rep | A, SM | Spec *(Task 05)* |
| GET | `/api/companies/:id` | Details incl. intent breakdown; out of scope or archived → 404 | All (scoped) | Spec *(Task 05)* |
| PUT | `/api/companies/:id` | Update, incl. `assignedTo` | A, SM | Spec *(Task 05)* |
| DELETE | `/api/companies/:id` | Archive (soft delete) | A (Q-06) | Spec *(Task 05)* |

#### Contacts
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/contacts` | List; `companyId`, `search` (case-insensitive prefix on first name, last name or email), `sort` (`lastName`, `firstName`, `createdAt`), pagination | All (scoped) | Spec *(Task 06)* |
| POST | `/api/contacts` | Create contact; company outside the user's scope → 400; duplicate `(company, email)` → 409 | A, SM, SR (scoped) | Spec *(Task 06)* |
| GET | `/api/contacts/:id` | Contact details | All (scoped) | Approved *(Task 06)* |
| PUT | `/api/contacts/:id` | Update contact (company cannot change) | A, SM, SR (scoped) | Approved *(Task 06)* |
| DELETE | `/api/contacts/:id` | Delete contact; its leads keep going with no contact | A, SM | Approved *(Task 06)* |

#### Leads
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/leads` | List; `status`, `assignedTo` (user id or `unassigned`), `companyId`, `sort` (`createdAt`, `estimatedValue`, `nextFollowUpAt`, `title`), pagination; notes omitted | A, SM, SR (scoped) | Spec *(Task 06)* |
| POST | `/api/leads` | Create lead; contact must belong to the company → else 400; a rep's lead is assigned to the rep | A, SM, SR (scoped) | Spec *(Task 06)* |
| PUT | `/api/leads/:id` | Update status, assignee, value, follow-up date (company cannot change); invalid assignee → 400 | A, SM, SR (scoped) | Spec *(Task 06)* |
| GET | `/api/leads/:id` | Lead details with notes and their authors | A, SM, SR (scoped) | Approved *(Task 06)* |
| DELETE | `/api/leads/:id` | Delete lead | A, SM | Approved *(Task 06)* |
| POST | `/api/leads/:id/notes` | Add a note / interaction (201, returns the lead) | A, SM, SR (scoped) | Approved *(Task 06)* |

#### Activities
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/activities` | Timeline; `companyId`, `eventType`, `from`, `to`, pagination; newest first; no visitor or session ids | All (scoped) | Spec *(Task 07)* |
| POST | `/api/activities` | Record a tracking event (`X-Site-Key` header): 201, or 200 `{ duplicate: true }` for a repeated `eventId`; `repeat_visit`, `occurredAt` and `company` are rejected (400) | Site key (public, rate limited) | Spec *(Task 07)* |
| POST | `/api/activities/identify` | Link a `visitorId` to a company domain; back-fills earlier anonymous events; answers `{ identified, updated }` | Site key (public, rate limited) | Approved *(Task 07)* |

#### Campaigns
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/campaigns` | List; `status`, pagination | A, SM, MM | Spec *(Task 09)* |
| POST | `/api/campaigns` | Create campaign | A, MM | Spec *(Task 09)* |
| GET | `/api/campaigns/:id` | Details + analytics (targeted companies, contacts, enquiries, conversions, conversion rate) | A, SM, MM | Approved *(Task 09)* |
| PUT | `/api/campaigns/:id` | Edit, change status | A, MM | Approved *(Task 09)* |
| DELETE | `/api/campaigns/:id` | Archive | A, MM | Approved *(Task 09)* |
| GET | `/api/campaigns/:id/matching-companies` | Companies matching the target criteria (preview) | A, MM | Approved *(Task 09)* |
| GET | `/api/campaigns/:id/accounts` | Companies in the campaign | A, SM, MM | Approved *(Task 09)* |
| POST | `/api/campaigns/:id/accounts` | Add selected companies `{ companyIds: [] }` | A, MM | Approved *(Task 09)* |
| DELETE | `/api/campaigns/:id/accounts/:companyId` | Remove a company | A, MM | Approved *(Task 09)* |

#### Tasks
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/tasks` | List; `view` (`pending` = Pending/In Progress not yet due, `overdue` = Overdue or open and past due, `completed`), `status`, `assignedTo`, `sort` (`dueDate`, `createdAt`, `completedAt`), pagination | All (scoped) | Spec *(Task 10)* |
| POST | `/api/tasks` | Create task; assignee defaults to the caller (rep and Marketing Manager: self only; SM: self or own team; Admin: any active user); `company` / `lead` must be in the caller's scope, a lead brings its company; `dueDate` is an ISO date-time with a time zone | All (assignment scoped) | Spec *(Task 10)* |
| GET | `/api/tasks/:id` | Task details; outside the caller's scope → 404 | All (scoped) | Approved *(Task 10)* |
| PUT | `/api/tasks/:id` | Update / change status / complete (`completedAt` set); `Overdue` cannot be set by hand; a past-due task moved to a future date becomes Pending | All (scoped) | Approved *(Task 10)* |
| DELETE | `/api/tasks/:id` | Delete task (others → 403) | Creator, A, SM | Approved *(Task 10)* |

#### Notifications
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/notifications` | Own notifications, newest first; `unread=true`; pagination; `meta.unreadCount` | All | Spec *(Task 10)* |
| PATCH | `/api/notifications/:id/read` | Mark one as read (someone else's → 404) | All (own) | Approved *(Task 10)* |
| PATCH | `/api/notifications/read-all` | Mark all as read; returns `{ updated }` | All (own) | Approved *(Task 10)* |

#### Analytics
| Method | Endpoint | Purpose | Access | Status |
|---|---|---|---|---|
| GET | `/api/analytics/dashboard` | `{ role, metrics, charts }`: the eight Spec Module 7 metrics and six chart series, each query starting from the caller's scope; widgets a role does not get are left out (rep: no campaigns or rep comparison; Marketing Manager: no lead widgets) | All | Spec *(Task 11)* |

#### AI **[Optional — not in core scope]**
| Method | Endpoint | Purpose | Status |
|---|---|---|---|
| POST | `/api/ai/companies/:id/summary` | AI account summary (Spec §12.1) | Proposed, optional |
| POST | `/api/ai/assistant` | Sales assistant question (Spec §12.2) | Proposed, optional |
| POST | `/api/ai/search` | Natural-language → company filters (Spec §12.3) | Proposed, optional |
| POST | `/api/ai/campaign-content` | Campaign description generator (Spec §12.5) | Proposed, optional |

### 5.5 Socket.IO events **[Approved — Task 10]**

| Direction | Event | Payload | Notes |
|---|---|---|---|
| client → server | *(handshake)* | `{ auth: { token } }` | Same checks as `authenticate` (signature, active user, `tokenVersion`); missing or invalid token → connection refused. Clients send no other events. |
| server → client | `notification:new` | Notification document | Sent to room `user:<id>` (every open tab of that user) after the DB insert succeeds |

The server always **saves first, emits second**, so a user who is offline still sees the notification in the Notifications page. Recipients who are inactive are skipped; `dedupeKey` is stored per recipient (`<key>:<userId>`). A failed notification is logged and never undoes the change that caused it.

### 5.6 Notification triggers **[Spec Module 8]**

| Trigger | Generated in | Recipients |
|---|---|---|
| High-intent company identified | `intentScoring.service` (level becomes High; not for the seed's `recalculateAll`) | Assigned rep; if none, Sales Managers |
| New lead assigned | `lead.service` (assignee set or changed; a new lead with no assignee, e.g. a website enquiry, goes to every Sales Manager) | New assignee (not when they assigned it themselves) |
| Task approaching due date | `taskReminders.job` (due within 24 h; once per task and due date) | Task assignee |
| Lead status changed | `lead.service` | Assigned rep and their manager; Sales Managers if unassigned (never the user who made the change, nor a new assignee already sent `lead_assigned`) |
| Campaign reached its target | `campaignAnalytics.service` (conversions ≥ `targetConversions`; Active campaigns; checked on a conversion, on adding companies and on edits; once per campaign) | Campaign creator |

### 5.7 Validation approach

- Every route that takes input declares a **Zod** schema for `body`, `params`, and/or `query` in `validators/`, applied with the `validate` middleware **before** the controller.
- Schemas are **strict** (unknown fields rejected) — this blocks mass assignment (e.g. a user sending `role: "admin"` on register or profile update).
- `:id` params are checked as valid ObjectIds → 400 instead of a cast error.
- Query params are coerced (numbers, enums) so they can never become MongoDB operator objects.
- Mongoose schema validation (required, enum, min/max) is the second line of defence.

### 5.8 Error-handling strategy

- Services throw `ApiError(status, code, message, details?)` for expected failures (not found, forbidden, conflict).
- Express 5 forwards rejected async handlers to the error middleware automatically — no try/catch in controllers.
- `errorHandler.js` is the **only** place that formats errors. It maps: `ApiError` → its status; Zod error → 400; Mongoose `CastError` → 400; duplicate key `11000` → 409; JWT errors → 401; anything else → 500 with a generic message.
- Stack traces are logged on the server and never sent to clients in production.
- On the client, `apiClient.js` normalizes every failure to `{ status, code, message, details }`; a 401 clears the session and redirects to `/login`.

---

## 6. Architectural Decisions (ADR)

Status for each: **Approved by spec** = mandated by the project specification; **Proposed** = chosen here, awaiting approval.

### ADR-01 — Technology stack
- **Decision:** MERN — MongoDB, Express.js, React.js, Node.js — with JavaScript (ES modules). **Approved by spec.**
- **Reason:** Required by Spec §4. One language across client, server, and tracking script.
- **Alternatives:** TypeScript on top of MERN; other stacks are not allowed by the spec.
- **Trade-offs:** JavaScript keeps the learning curve low and matches the spec wording; TypeScript would catch more errors at build time but adds tooling. Can be revisited later without changing the architecture.

### ADR-02 — Repository layout
- **Decision:** One repository with three independent apps: `client/`, `server/`, `demo-site/`. **Approved 2026-12-09.**
- **Reason:** The spec requires one GitHub repo containing frontend and backend; the demo site is a separate website that must only reach the API like an external script would.
- **Alternatives:** Separate repos; npm workspaces monorepo with a shared package.
- **Trade-offs:** Simple to clone, run, and grade. No shared package means enum constants are duplicated in two files (controlled by Rule R9).

### ADR-03 — Frontend build and styling
- **Decision:** React with **Vite**, **Tailwind CSS**, **React Router**, **Recharts**. **Approved 2026-12-09** (Tailwind and Recharts are each one of two options allowed by Spec §4.1).
- **Reason:** Vite gives fast dev builds; Tailwind lets reusable components share consistent styling without a separate CSS architecture; Recharts is declarative React components, a natural fit.
- **Alternatives:** Bootstrap; Chart.js; Create React App (deprecated); Next.js (adds server rendering the project does not need).
- **Trade-offs:** Tailwind class lists can get long — mitigated by putting styling into `components/ui`. Recharts is less flexible than D3 but covers every required chart.

### ADR-04 — Frontend state management
- **Decision:** **TanStack Query** for server state; **React Context** only for auth, socket, and toasts; URL query params for list filters. **Approved 2026-12-09.**
- **Reason:** Almost all state in MarketPulse is server data. TanStack Query provides caching, de-duplicated requests, loading/error flags, and invalidation after mutations — directly addressing Spec §10 (loading states, error handling) and §11 (avoid unnecessary API requests, keep dashboard in sync).
- **Alternatives:** Redux Toolkit (+ RTK Query); plain `useEffect` + `useState`; Zustand.
- **Trade-offs:** One extra library to learn; in exchange, far less hand-written fetch/loading/cache code. Redux would add boilerplate for little benefit because there is little client-only state.

### ADR-05 — Backend architecture
- **Decision:** Layered Express app: **routes → middleware → controllers → services → models**, organized by module. **Express 5.** **Approved 2026-12-09** (layering follows the folder structure suggested in Spec §9).
- **Reason:** Spec §9 requires separating business logic from route definitions and centralized error handling. Services can be unit-tested without HTTP. Express 5 handles async errors natively.
- **Alternatives:** Fat controllers; NestJS; feature folders with everything per module in one directory.
- **Trade-offs:** More files per feature than fat controllers, but each file has one job and the rules in §8 stay enforceable. NestJS would enforce this structure but is outside the MERN brief and heavier to learn.

### ADR-06 — Database and modelling
- **Decision:** MongoDB with Mongoose; references between collections; embed only bounded child data (lead notes); cache intent score on the company. **Database approved by spec; modelling choices approved 2026-12-09.**
- **Reason:** References avoid duplication (Spec §8). Lead notes are small and always read with their lead. Caching the score makes sorting/filtering by intent a simple indexed query.
- **Alternatives:** Embed contacts in companies; compute intent score on every read; separate `notes` collection.
- **Trade-offs:** The cached score must be recalculated whenever activities change — handled in one place (`intentScoring.service`). References need `populate`/`$lookup` for joined views.

### ADR-07 — Authentication strategy
- **Decision:** Stateless **JWT** access token (HS256, ~8 h expiry) sent as `Authorization: Bearer`; passwords hashed with **bcrypt** (cost 12); `tokenVersion` on the user to invalidate old tokens after a password change. **JWT and bcrypt approved by spec; storage and expiry approved 2026-12-09.**
- **Reason:** Spec §4.2 requires JWT and bcrypt. A Bearer header works identically for REST calls and the Socket.IO handshake, and for client and API on different domains.
- **Alternatives:** Session cookies with a server-side store; httpOnly cookie carrying the JWT; access + refresh token pair; OAuth.
- **Trade-offs:** Token kept in `localStorage` is readable by injected scripts (XSS); mitigated by React's escaping, no `dangerouslySetInnerHTML`, Helmet headers, and short expiry. No refresh tokens means users log in again after expiry — acceptable for this scope. Moving to an httpOnly cookie later changes only `apiClient.js`, `authenticate.js`, and the socket handshake.

### ADR-08 — Authorization model
- **Decision:** Two-layer RBAC: role check in `authorize` middleware + data scope in `accessScope.service`. Self-registration always creates a `sales_rep`; only Admins change roles; first Admin comes from the seed script. **Approved 2026-12-09.**
- **Reason:** Spec §5 needs both "what can this role do" and "which records can this user see" (assigned companies, team leads). Allowing users to pick a role at registration would let anyone become Admin.
- **Alternatives:** Permission-string ACL per user; role checks inside each controller.
- **Trade-offs:** Fixed roles are simpler but less flexible than per-user permissions; enough for four spec-defined roles.

### ADR-09 — Activity tracking and scoring
- **Decision:** Static demo site + `tracker.js` → `POST /api/activities` with a public site key; client-generated `eventId` with a unique index; server-derived `repeat_visit`; score recalculated from stored activities (once per event type per session, capped at 100). **Approved 2026-12-09.**
- **Reason:** Spec Module 5 requires backend scoring and duplicate protection. Recomputing is idempotent and produces the score breakdown for free.
- **Alternatives:** Increment the score per event; queue-based ingestion (e.g. a message broker); score on the client.
- **Trade-offs:** Recomputing costs one aggregation per event — trivial at demo volumes, and bounded by the company's activity count. A public site key can be copied from the page; acceptable because the endpoint only accepts whitelisted event types, is rate limited, and CORS-restricted to the demo-site origin.

### ADR-10 — Real-time notifications and scheduled jobs
- **Decision:** **Socket.IO** on the same HTTP server as Express, one room per user; **node-cron** inside the server process for reminders and overdue marking. **Socket.IO approved by spec; node-cron approved 2026-12-09.**
- **Reason:** Spec Module 8 requires Socket.IO and persisted notifications. Time-based notifications need a scheduler.
- **Alternatives:** Polling; Server-Sent Events; external cron service or job queue.
- **Trade-offs:** In-process jobs and sockets keep deployment to one service, but require a host that runs a persistent Node process (not serverless). Running more than one server instance would need the Socket.IO Redis adapter and a single job runner — see §7.7.

### ADR-11 — API communication and validation
- **Decision:** REST + JSON with a uniform response envelope; **Axios** client with interceptors; **Zod** request schemas on the server; **React Hook Form** on the client. **REST and Axios approved by spec; envelope, Zod, React Hook Form approved 2026-12-09.**
- **Reason:** One predictable response shape simplifies every frontend hook. Zod schemas double as documentation of the request contract and coerce query params safely.
- **Alternatives:** GraphQL; Fetch API; express-validator or Joi; hand-written form state.
- **Trade-offs:** Two validation layers (client + server) to keep aligned; the server is always the authority.

### ADR-12 — Error handling
- **Decision:** `ApiError` thrown from services, one `errorHandler` middleware, normalized errors on the client, toast + inline field messages in the UI. **Approved 2026-12-09** (centralized handling required by Spec §9).
- **Reason:** Consistent status codes and messages (Spec §11 reliability and usability).
- **Alternatives:** Per-controller try/catch and ad-hoc responses.
- **Trade-offs:** Requires discipline to always throw `ApiError` for expected cases; rewarded by never leaking stack traces.

### ADR-13 — Testing strategy
- **Decision:** **Postman** collection for manual API testing **[Spec]**; **Jest + Supertest + mongodb-memory-server** for server unit and integration tests; **Vitest + React Testing Library** for key client components and hooks. **Approved 2026-12-09** (beyond Postman).
- **Reason:** Spec §14 lists scenarios (invalid login, unauthorized access, role permissions, score calculation…) that are cheapest to guard with automated integration tests against a throwaway database.
- **Alternatives:** Postman only; Cypress / Playwright end-to-end tests.
- **Trade-offs:** Automated tests take time to write; priority goes to the highest-risk logic: auth, RBAC scoping, intent scoring, duplicate events, campaign matching, analytics numbers.

### ADR-14 — Deployment approach
- **Decision:** Client and demo site as static builds on a static host (e.g. Vercel or Netlify); server as a persistent Node web service (e.g. Render or Railway); database on MongoDB Atlas. **Approved 2026-12-09** — specific providers still open (Q-03).
- **Reason:** Static hosting is free and fast for the SPA; the server needs a long-running process for Socket.IO and cron.
- **Alternatives:** Single host serving both client and API; containers on a VPS; serverless functions (incompatible with Socket.IO and cron as designed).
- **Trade-offs:** Three deploy targets to configure; requires CORS allowlist and correct `VITE_API_URL`. Free-tier servers may sleep, delaying the first request.

---

## 7. Security and Scalability

### 7.1 Authentication and authorization
- Passwords hashed with bcrypt; never returned in any response (`select: false` + `toJSON` transform).
- Login returns one generic message for unknown email and wrong password (no user enumeration).
- Login route rate limited (e.g. 10 attempts / 15 min / IP).
- `authenticate` reloads the user on every request, so deactivation and role changes take effect immediately.
- Every protected endpoint has an explicit `authorize(...)` list — no implicit "any logged-in user" on write routes.
- Every data access goes through the scope helper; out-of-scope records return 404.
- Socket connections are authenticated with the same JWT; a user can only join their own room.

### 7.2 Input validation
- Strict Zod schemas on all inputs (body, params, query), unknown fields rejected.
- ObjectId validation on all `:id` params.
- `mongoose.set('sanitizeFilter', true)` plus type coercion so user input cannot inject query operators (`$gt`, `$where`).
- String length limits and enums on every free-text and status field.
- JSON body size limit (e.g. 100 kb).

### 7.3 Data protection
- HTTPS everywhere in deployment.
- `helmet` security headers; CORS allowlist containing only `CLIENT_URL` and `DEMO_SITE_URL`.
- API responses expose only needed fields (projections); no internal fields (`password`, `tokenVersion`, `__v`).
- The demo site never receives internal data; the tracking endpoints return only a status.

### 7.4 Environment variables and secrets

| App | Variable | Purpose |
|---|---|---|
| server | `NODE_ENV` | `development` / `production` / `test` |
| server | `PORT` | HTTP port |
| server | `MONGODB_URI` | Database connection string |
| server | `JWT_SECRET` | Token signing secret (long, random) |
| server | `JWT_EXPIRES_IN` | Token lifetime, e.g. `8h` |
| server | `CLIENT_URL` | Allowed CORS origin for the SPA |
| server | `DEMO_SITE_URL` | Allowed CORS origin for the demo site |
| server | `TRACKING_SITE_KEY` | Expected demo-site key |
| server | `SEED_DEFAULT_PASSWORD` | Password for seeded demo users (development only) |
| server | `LLM_API_KEY` | **[Optional]** AI features only |
| client | `VITE_API_URL` | API base URL |
| client | `VITE_SOCKET_URL` | Socket.IO URL |

Rules: real values live only in `.env` files that are git-ignored; each app ships a `.env.example` (Deliverable 6). `config/env.js` validates required variables at startup and refuses to start if one is missing. `VITE_*` variables are public by design — never put a secret in them.

### 7.5 Error handling
See §5.8. Production responses contain no stack traces or database messages.

### 7.6 Performance
- Server-side pagination, filtering, and sorting on indexed fields (§4.4).
- `.lean()` and projections on list queries.
- Dashboard computed with aggregation pipelines run in parallel (`Promise.all`) in one request.
- Debounced search input; TanStack Query caching prevents duplicate requests.
- Route-level code splitting (`React.lazy`) for heavy pages (Dashboard charts).
- Intent recalculation touches only the affected company.

### 7.7 Scalability path (not needed for the project scope)
The design runs as **one server instance**, which is enough for a demo. If it ever had to scale out:
- Socket.IO → add the Redis adapter so emits reach users connected to any instance.
- node-cron → move to a single dedicated worker (or a job queue) so jobs do not run once per instance; `dedupeKey` already prevents duplicate notifications.
- Tracking ingestion → put a queue between `POST /api/activities` and scoring if event volume grows.
- Dashboard → cache aggregation results briefly or pre-compute daily rollups.

None of these require changing controllers or the client.

---

## 8. Architecture Consistency Rules

These rules apply to every contributor, human or AI coding agent. Breaking one requires updating this document first and getting approval.

**Layering**
- **R1.** Routes only wire path + middleware + controller. No logic in route files.
- **R2.** Controllers only read the request, call one service method, and send the response. They never import models.
- **R3.** Business logic lives in `server/src/services/`. If logic is needed in two places, it goes into a service, not copied.
- **R4.** Intent scores, permissions, and analytics numbers are calculated **only on the server**. The client displays them.

**Security**
- **R5.** Every new protected route declares `authenticate`, an explicit `authorize(...)`, and a `validate(...)` schema.
- **R6.** Every query on user-owned data uses `accessScope.service`. Never trust IDs from the client without the scope filter.
- **R7.** No secrets in code, commits, `VITE_*` variables, or `demo-site/js/config.js`.

**Consistency**
- **R8.** All error responses come from `errorHandler.js`; all success responses use the envelope in §5.2.
- **R9.** Roles, statuses, event types, and score weights are defined once in `server/src/utils/constants.js` and mirrored once in `client/src/constants/`. Change both together.
- **R10.** Server state uses TanStack Query hooks in `features/<module>/`. Do not add Redux, Zustand, or another global store without an approved ADR.
- **R11.** HTTP calls go through `lib/apiClient.js`. Components never call Axios or `fetch` directly.
- **R12.** Reuse `components/ui`, `components/data`, and `components/charts` before creating a new component. Module-specific components stay in their feature folder.
- **R13.** Notifications are created only via `notification.service` (save, then emit).

**Naming**
- **R14.** Server files: `<module>.routes.js`, `<module>.controller.js`, `<module>.service.js`, `<module>.validator.js`; models in PascalCase singular (`Company.js`). React components and pages in PascalCase; hooks start with `use`.
- **R15.** API paths are lower-case, plural, hyphenated (`/matching-companies`). JSON fields are camelCase.

**Change control**
- **R16.** Do not add a dependency if the existing stack already covers the need. A new dependency must be justified in the PR description.
- **R17.** A new endpoint is added to §5.4 (and `docs/api.md`) with status **Proposed** until approved.
- **R18.** When an approved decision changes, update the relevant ADR and section of this document in the same change.

---

## 9. Technical Constraints and Assumptions

### 9.1 Verified technical information
- Task 00 is done: `client/` (Vite 8 + React 19 starter), `server/` (empty folder tree, ES modules), and `demo-site/` (empty folder tree) are scaffolded with ESLint 10 + Prettier 3. **No application features exist yet.**
- Development verified on Node.js 26.14.0 and npm 11.21.3; both apps require Node.js ≥ 22.12.0 (`engines`).
- Requirements come from the MarketPulse project specification (modules 1–8, Sections 4–15).
- Required stack: MongoDB, Express.js, React.js, Node.js, JavaScript, React Router, Axios or Fetch, Recharts or Chart.js, Tailwind or Bootstrap, JWT, bcrypt, Mongoose, Socket.IO, Postman; Multer where applicable.
- Required collections: Users, Companies, Contacts, Leads, Activities, Campaigns, CampaignAccounts, Tasks, Notifications.
- Required roles: Admin, Sales Manager, Sales Representative, Marketing Manager.
- Required scoring weights, intent classification bands, lead statuses, task statuses, and campaign statuses as listed in the spec.

### 9.2 Approved architectural decisions (mandated by the spec)
- MERN stack with JavaScript (ADR-01).
- JWT authentication + bcrypt hashing, validated on the backend (ADR-07).
- Role-based access control enforced on the backend (ADR-08, role layer).
- Backend-only intent scoring with duplicate-event protection (ADR-09, requirement).
- Socket.IO real-time notifications persisted in MongoDB (ADR-10, requirement).
- MongoDB aggregation pipelines for analytics.
- Server-side pagination; centralized error handling; secrets in environment variables.

### 9.3 Decisions approved by the developer (2026-12-09)
All items below were proposed in this document and approved in Task 00 (see [decisions.md](./decisions.md)). Endpoints in §5.4 and socket events in §5.5 stayed **Proposed** until each was built and reviewed; after the Task 12 review every built endpoint is Approved, and only the optional AI endpoints (Task 14) remain Proposed.

- Repo layout with `client/`, `server/`, `demo-site/` (ADR-02).
- Vite, Tailwind CSS, Recharts (ADR-03).
- TanStack Query + Context for state (ADR-04).
- Layered Express 5 backend with a service layer and `accessScope` (ADR-05, ADR-08).
- Cached intent score on Company; embedded lead notes (ADR-06).
- Bearer token in `localStorage`, ~8 h expiry, `tokenVersion`, no refresh token (ADR-07).
- Self-registration defaults to `sales_rep`; first Admin from seed script (ADR-08).
- Scoring method: once per event type per session, capped at 100, recomputed (ADR-09, §3.3).
- Visitor identification via contact form / domain-based "simulate visitor" form (§3.4).
- node-cron for reminders and overdue marking (ADR-10).
- Zod, React Hook Form, response envelope (ADR-11).
- Jest/Supertest/Vitest testing stack (ADR-13).
- Hosting approach (ADR-14) — specific providers still open (Q-03).
- Added fields not named in the spec: `Company.domain`, `Company.assignedTo`, `Company.intentLevel`, `Company.intentBreakdown`, `Company.isArchived`, `User.manager`, `User.tokenVersion`, `Lead.estimatedValue`, `Lead.source`, `Campaign.targetConversions`, `Notification.dedupeKey`.

### 9.4 Assumptions
- A "team" is the set of Sales Reps whose `manager` is a given Sales Manager.
- Company size is derived from employee count: Small < 50, Medium 50–249, Large ≥ 250.
- "Conversion rate" (dashboard) = converted leads ÷ total leads × 100.
- Campaign attribution: an enquiry or conversion counts for a campaign when it comes from a company in that campaign **and** occurs between the campaign's start and end dates.
- Campaign conversion rate = targeted companies with at least one converted lead ÷ total targeted companies × 100.
- "Revenue pipeline" = sum of `estimatedValue` of leads not in Converted or Lost.
- "Task approaching due date" = due within the next 24 hours.
- Data volumes stay at demo scale (thousands of records, not millions); one server instance is enough.
- Multer is not needed in core scope (the brochure is a static file); it would be added only if a file-upload feature (e.g. profile avatar) is approved.

### 9.5 Unknown or unresolved
*Resolved in Task 00: individual project (Q-01); no fixed deadline (Q-02); client and tooling versions are recorded in each `package.json`. Server runtime libraries are pinned when each is added.*

- Final hosting providers and domains for client, server, and demo site.
- Whether Sales Managers should be able to archive companies.
- Value and meaning of `targetConversions` per campaign (count of converted leads vs. enquiries).
- Which, if any, optional AI features (Spec §12) will be built, and which LLM provider.
