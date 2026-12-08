# MarketPulse Architecture

## 1. Purpose and scope

This document describes the target architecture for MarketPulse from the supplied SRS. MarketPulse is an educational B2B sales and marketing intelligence application built with the MERN stack. It centralizes company accounts, contacts, leads, website activity, buying intent, campaigns, tasks, notifications, and analytics.

The architecture covers the required initial product. AI summaries, a sales assistant, natural language search, advanced scoring, and AI campaign generation are optional extensions and are kept outside the core request path.

## 2. Architecture principles

- Keep the required MERN stack as the primary application architecture.
- Keep business rules in backend services, not in React components or route handlers.
- Enforce authentication, authorization, and input validation on the backend.
- Keep durable business records in MongoDB; use Socket.IO only to deliver live updates for records already persisted.
- Model relationships with MongoDB references and avoid unnecessary duplication.
- Make company activity ingestion and intent-score updates idempotent.
- Use server-side filtering, sorting, pagination, and aggregation for data-heavy views.
- Treat visitor-to-company association as a demonstration feature. Do not rely on IP-based company identification or commercial enrichment.

## 3. System context

```mermaid
flowchart LR
    User[Admin, sales, and marketing users]
    CRM[MarketPulse web app\nReact and React Router]
    Demo[Demonstration ERP website\nTracked pages and forms]
    API[MarketPulse backend\nNode.js and Express REST API]
    RT[Socket.IO notification channel]
    DB[(MongoDB\nMongoose models and aggregations)]
    OptionalAI[Optional AI provider\nfor extension features]

    User --> CRM
    CRM -->|HTTPS REST requests| API
    CRM <-->|Authenticated live events| RT
    Demo -->|Activity and enquiry events| API
    API --> DB
    API --> RT
    API -. optional extension calls .-> OptionalAI
```

The React application is the authenticated workspace for internal users. The demonstration ERP site is a separate browser client that sends tracked visitor events and enquiries to the backend. The Express application owns the REST API, authentication, authorization, validation, business services, and Socket.IO server. MongoDB is the system of record.

The SRS does not prescribe hosting, domain layout, or an AI provider. Those deployment choices remain environment-specific and must not change the logical boundaries above.

## 4. Logical components

### 4.1 React web application

- Provides login, registration, dashboard, company, contact, lead, campaign, task, notification, user-management, and profile screens.
- Uses React Router for navigation and reusable components for forms, tables, charts, and status displays.
- Calls the backend through Axios or Fetch; handles loading, validation, and API error states.
- Uses protected routes for navigation, while treating backend authorization as the actual security boundary.
- Applies role-aware navigation and presentation, without relying on hidden UI controls to protect data.
- Opens an authenticated Socket.IO connection for live notifications and refreshes relevant data through the API.

### 4.2 Demonstration ERP website and activity client

- Serves the fictional ERP site's home, product, pricing, about, and contact pages, plus brochure download.
- Emits events for page visits, brochure downloads, enquiries, and repeat visits.
- Includes a session identifier and event metadata. During the educational demonstration, a company or visitor association is explicitly simulated or supplied through a demonstration form.
- Does not perform anonymous identity resolution or IP-based account enrichment.

### 4.3 Express API and middleware

The backend is organized by responsibility:

```text
backend/
  config/       environment and MongoDB connection
  models/       Mongoose schemas and indexes
  routes/       REST endpoint declarations
  controllers/  HTTP request and response mapping
  middleware/  authentication, role checks, validation, and errors
  services/     business rules and cross-collection workflows
  utils/        shared helpers
  app.js        Express app and middleware wiring
  server.js     HTTP and Socket.IO startup
```

Route handlers delegate to controllers and services. Services own intent scoring, lead assignment, campaign targeting, task state, notification creation, and analytics query logic. A centralized error handler maps validation, authentication, authorization, missing-record, and unexpected errors to suitable HTTP status codes without leaking sensitive details.

### 4.4 MongoDB persistence

Mongoose models represent the SRS collections, validate required fields and enums, apply timestamps, and define indexes for common lookup paths. MongoDB aggregation pipelines support dashboard metrics and campaign analytics. Server-side pagination and filtering keep large company, lead, and activity lists bounded.

### 4.5 Realtime notification delivery

Socket.IO is hosted with the backend HTTP server. The backend authenticates the socket connection, derives the user identity from the verified session, and emits notifications only to the authorized recipient. Notification records are written to MongoDB before they are emitted; the REST notification endpoint remains the durable history and recovery path if a client was offline.

## 5. Data architecture

The following records and relationships reflect the SRS. MongoDB ObjectId references are used where records are owned or associated across collections.

```mermaid
erDiagram
    USERS ||--o{ LEADS : assigned_to
    USERS ||--o{ CAMPAIGNS : created_by
    USERS ||--o{ TASKS : assigned_to
    USERS ||--o{ NOTIFICATIONS : recipient
    COMPANIES ||--o{ CONTACTS : has
    COMPANIES ||--o{ LEADS : has
    CONTACTS ||--o{ LEADS : associated_with
    COMPANIES ||--o{ ACTIVITIES : receives
    CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : targets
    COMPANIES ||--o{ CAMPAIGN_ACCOUNTS : included_in
    COMPANIES ||--o{ TASKS : related_to
    LEADS ||--o{ TASKS : followed_up_by

    USERS {
      ObjectId id
      string name
      string email
      string passwordHash
      string role
    }
    COMPANIES {
      ObjectId id
      string name
      string industry
      string location
      string size
      string status
      number intentScore
      string intentClass
    }
    CONTACTS {
      ObjectId id
      ObjectId companyId
      string firstName
      string lastName
      string email
      string designation
    }
    LEADS {
      ObjectId id
      ObjectId companyId
      ObjectId contactId
      ObjectId assignedTo
      string status
    }
    ACTIVITIES {
      ObjectId id
      ObjectId companyId
      string visitorId
      string eventId
      string sessionId
      string eventType
      date occurredAt
    }
    CAMPAIGNS {
      ObjectId id
      ObjectId createdBy
      string status
      date startDate
      date endDate
    }
    CAMPAIGN_ACCOUNTS {
      ObjectId id
      ObjectId campaignId
      ObjectId companyId
    }
    TASKS {
      ObjectId id
      ObjectId assignedTo
      ObjectId companyId
      ObjectId leadId
      string status
      date dueAt
    }
    NOTIFICATIONS {
      ObjectId id
      ObjectId recipientId
      string type
      date createdAt
      date readAt
    }
```

`CampaignAccounts` is the association between campaigns and targeted companies. A campaign stores its targeting criteria and lifecycle data; the association records which companies are selected. Activities may reference a company or carry a simulated visitor identifier when the demonstration flow has not associated a visitor with a known company. Tasks can be related to a company, a lead, or both where appropriate.

Key index families include unique user email, company search/filter fields, company and contact references, lead assignment and status, activity company/session/event identifiers, campaign-to-company associations, task assignee/status/due date, and notification recipient/read state. Exact compound indexes should follow the implemented query patterns.

## 6. Request and event flows

### 6.1 Sign-in and protected API request

1. The React client submits registration or login details to `/api/auth/register` or `/api/auth/login` over HTTPS.
2. The backend validates input. Registration hashes the password with bcrypt and stores only the password hash. Login compares the submitted password with the stored hash.
3. On successful login, the backend issues a JWT for the authenticated user and role. The client supplies the token on protected API requests.
4. Authentication middleware verifies the token and establishes the request identity. Role middleware and resource-level checks authorize the operation.
5. Controllers call services, which perform validated business operations through Mongoose. Responses omit password hashes and other sensitive fields.

The SRS requires JWT authentication, but does not specify token lifetime, refresh-token behavior, or browser token storage. These policies must be selected and documented during implementation. Frontend route guards are usability controls only; every protected API and Socket.IO connection must be validated by the backend.

### 6.2 Visitor activity and intent scoring

1. A tracked action on the demonstration ERP site creates an activity event with event type, page, timestamp, session identifier, metadata, and the demonstration company or visitor association.
2. The client posts the event to the activity API. The backend validates the event and checks its idempotency key so a retried event is not counted twice.
3. The activity is persisted. The intent-scoring service applies the configured points for the event and repeated visits, caps the company score at 100, and derives Low (0–39), Medium (40–69), or High (70–100) intent.
4. The company’s current score and classification are stored for account-list sorting and display; the activity history supports the score breakdown and audit trail.
5. If the event causes a high-intent notification or another configured notification, the backend persists a notification and emits it to authorized connected users.

Scoring is a backend responsibility. An event identifier or equivalent unique idempotency key should be indexed so duplicate delivery cannot inflate the score. Where MongoDB transaction support is available, persist the event and score update atomically; otherwise, provide a recomputation path from activity history to repair a partially applied projection.

### 6.3 Lead assignment and task notification

1. An authorized user creates or updates a lead through the REST API.
2. The backend validates company/contact references and role permissions, persists the lead, and records its assignee and status.
3. The service creates durable notifications for events such as a new assignment or status change.
4. The backend emits those notifications over the authenticated Socket.IO connection. The recipient can also retrieve notification history through `/api/notifications`.
5. Task due-date reminders and campaign target notifications use the same persistence-and-delivery path.

### 6.4 Campaign targeting and reporting

1. A marketing manager creates a campaign with target criteria such as industry, location, company size, and minimum intent score.
2. The backend validates the campaign and evaluates criteria against company records using MongoDB queries.
3. Selected companies are represented through `CampaignAccounts` associations.
4. Campaign analytics aggregate targeted companies, contacts, enquiries, converted leads, and conversion rate from persisted business records. Email delivery and advertising integrations are outside the required scope; demonstration-site engagement can stand in for campaign engagement.

### 6.5 Dashboard analytics

The React dashboard requests authorized metrics and chart series from `/api/analytics/dashboard`. The backend uses MongoDB aggregation pipelines over companies, leads, campaigns, and activities to calculate totals, lead stages, monthly lead generation, campaign performance, high-intent accounts, representative performance, conversion rate, and revenue pipeline. Authorization filters are applied before returning results so users see only data permitted by their role and assignment scope.

## 7. Authentication and authorization model

The application has four roles: Admin, Sales Manager, Sales Representative, and Marketing Manager. Authentication identifies a user; role and resource checks decide which actions and records that user can access.

| Capability | Admin | Sales Manager | Sales Representative | Marketing Manager |
|---|---|---|---|---|
| Manage users and roles | Full | No | No | No |
| View/manage companies | All | Team scope | Assigned scope | Targeting and campaign scope |
| Manage leads | All | Team leads | Assigned leads | Read campaign-related results |
| Assign leads/companies | Full | Team assignment | No | No |
| Manage campaigns | Full | View | View permitted campaigns | Create and manage |
| View analytics | Application-wide | Sales scope | Assigned scope | Marketing scope |
| Manage follow-up tasks | All | Team oversight | Assigned tasks | Campaign-related tasks as permitted |

This matrix summarizes the SRS role descriptions; each API action must also check record ownership, assignment, and team scope. The Admin has application-wide access. The backend must deny by default when a role or resource permission is absent.

## 8. API and interface boundaries

The frontend and demonstration site interact with the backend through versionable REST resources under `/api`. The SRS examples include:

- `/api/auth/*` for registration and login
- `/api/users` for user administration
- `/api/companies`, `/api/contacts`, and `/api/leads` for account and pipeline data
- `/api/activities` for event ingestion and activity history
- `/api/campaigns` for campaign definitions and performance
- `/api/tasks` and `/api/notifications` for follow-up work and notification history
- `/api/analytics/dashboard` for aggregated dashboard data

The examples are starting points; additional read, update, filtering, pagination, and detail endpoints are expected. REST handlers use appropriate HTTP status codes and a consistent error format. Socket.IO is a separate realtime delivery channel, not a replacement for durable REST reads or writes.

## 9. Security, reliability, and performance

### Security

- Hash passwords with bcrypt; never store or return plaintext passwords.
- Validate JWTs and enforce role and record-level authorization on every protected backend operation.
- Validate and normalize request data on the server, including MongoDB ObjectIds and allowed enum values.
- Keep secrets in environment variables; commit only documented placeholders in `.env.example`.
- Restrict Socket.IO subscriptions and emissions to the authenticated user's permitted notification scope.
- Avoid exposing sensitive data in API responses and return safe, meaningful errors.

### Reliability

- Centralize error handling for malformed requests, invalid identifiers, missing records, and unexpected failures.
- Persist notifications so disconnected clients can recover them later.
- Use idempotent activity ingestion and support score recomputation from the activity ledger.
- Use timestamps and schema validation consistently; prevent unauthorized or invalid state transitions.

### Performance

- Paginate company, contact, lead, task, and activity listings on the server.
- Index fields used by search, filters, sorting, ownership checks, and association lookups.
- Debounce interactive search in the client and avoid redundant API calls and React re-renders.
- Use MongoDB aggregation for dashboard and campaign analytics rather than transferring entire collections to the browser.

## 10. Deployment shape and configuration

The logical deployment consists of:

1. A static React application delivered to users' browsers.
2. A Node.js process running Express REST endpoints and the Socket.IO server.
3. A MongoDB deployment, either local for development or MongoDB Atlas as permitted by the SRS.
4. A separate static or frontend-hosted demonstration ERP site that can reach the activity API.

The browser clients communicate with the API over HTTPS in deployed environments. Backend configuration supplies the MongoDB connection string, JWT signing secret, allowed frontend origins, and server port through environment variables. The SRS does not choose a cloud host or CI/CD platform, so those are deployment decisions rather than architecture dependencies.

## 11. Optional AI extension boundary

AI-powered account summaries, a sales assistant, natural-language search, advanced scoring, and campaign content generation are optional. They should be added as backend services behind explicit API operations, with the core CRM, activity collection, rules-based scoring, and dashboards remaining functional without an AI provider. AI requests should receive only the minimum authorized account context needed for the operation, and generated text should not be treated as authoritative business data without user review.

## 12. Decisions left for implementation

The SRS defines the stack and core behaviors but leaves several implementation choices open. Before production use, the project should decide and document:

- JWT expiry, refresh behavior if any, browser storage, logout invalidation, and secret rotation.
- Exact team and record ownership rules for sales managers and representatives.
- Exact activity event schema, deduplication key, repeated-visit window, and score decay policy (the initial SRS does not define score decay).
- Whether local MongoDB runs as a replica set to support multi-document transactions.
- Whether campaign audience membership is a point-in-time snapshot or dynamically re-evaluated as company scores change.
- Production hosting, CORS origins, backups, monitoring, and deployment pipeline.

These decisions should be resolved without changing the SRS's required MERN architecture or promoting optional AI features into core dependencies.
