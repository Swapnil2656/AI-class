# MarketPulse API Reference

> **Status:** v1.0 · Task 12 · Last updated 2026-12-10 · Covers all 49 endpoints of the API as built.
> Examples were taken from a running API with the seed data (ids and long values shortened).
> Try every request in Postman: [`postman/`](./postman/).

- [1. Conventions](#1-conventions)
- [2. Errors](#2-errors)
- [3. Health](#3-health)
- [4. Auth](#4-auth)
- [5. Users](#5-users)
- [6. Companies](#6-companies)
- [7. Contacts](#7-contacts)
- [8. Leads](#8-leads)
- [9. Activities (tracking)](#9-activities-tracking)
- [10. Campaigns](#10-campaigns)
- [11. Tasks](#11-tasks)
- [12. Notifications](#12-notifications)
- [13. Analytics](#13-analytics)
- [14. Real-time events (Socket.IO)](#14-real-time-events-socketio)

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Base URL | `http://localhost:5000/api` locally; `<deployed API>/api` after Task 13 |
| Format | JSON in and out (`Content-Type: application/json`); request bodies up to 100 kB |
| Authentication | `Authorization: Bearer <token>`; the token comes from `POST /auth/register` or `POST /auth/login` and lasts `JWT_EXPIRES_IN` (8 h by default). Changing the password or being deactivated invalidates older tokens; there is no logout endpoint (the client discards its token). |
| Tracking | The two public tracking endpoints use the demo site's key in an `X-Site-Key` header instead of a token |
| Success envelope | `{ "success": true, "data": … }`; lists add `"meta": { "page", "limit", "total", "totalPages" }` |
| Pagination | `page` (≥ 1, default 1) and `limit` (1–100, default 20) on every list |
| Sorting | `sort=<field>` ascending, `sort=-<field>` descending; the allowed fields are listed per endpoint |
| Ids | 24-character hexadecimal MongoDB ids; anything else → `400` |
| Dates | Responses use ISO 8601 UTC (`2026-12-10T09:00:00.000Z`). Campaign dates are calendar days (`YYYY-MM-DD`); task due dates are date-times with a time zone. |
| Unknown fields | Bodies are strict: an unknown or server-owned field (`role` at registration, `intentScore`, `createdBy`, `convertedAt`, …) → `400`. Unknown query parameters are ignored. |
| Data scope | A record outside the caller's scope answers `404`, not `403`, so its existence is not revealed (architecture §7) |

**Roles:** **A** = Admin, **SM** = Sales Manager, **SR** = Sales Rep, **MM** = Marketing Manager. "All" = any signed-in user.

**Scope by role** (architecture §3.6):

| Data | A | SM | SR | MM |
|---|---|---|---|---|
| Companies | all | all | assigned to them | all (read) |
| Contacts | all | all | of their companies | all (read) |
| Leads | all | own team + unassigned | assigned to them | none |
| Activities | all | all | of their companies | all |
| Campaigns | all | read | none | create / edit their own |
| Tasks | all | self + team | own | own |
| Notifications | own | own | own | own |

---

## 2. Errors

Every error uses one envelope: `{ "success": false, "error": { "code", "message", "details"? } }`.

| Status | `code` | When | Example |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body, query or id; unknown field; nothing to update | see below |
| 400 | `VALIDATION_ERROR` | Valid shape but not allowed by a rule; `details` names the field (e.g. `assignedTo`: "must be you or an active sales rep in your team", `company`: "must be an active company you can access") | `{ "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [{ "field": "assignedTo", "message": "…" }] }` |
| 400 | `BAD_REQUEST` | An action that is never allowed (an Admin deactivating themselves) | `{ "code": "BAD_REQUEST", "message": "You cannot deactivate yourself or remove your own admin role" }` |
| 401 | `UNAUTHORIZED` | No token, invalid or expired token, wrong email or password, wrong site key | `{ "code": "UNAUTHORIZED", "message": "Authentication required" }` |
| 403 | `FORBIDDEN` | Signed in but the role may not do this; a deactivated account logging in | `{ "code": "FORBIDDEN", "message": "You do not have permission to perform this action" }` |
| 404 | `NOT_FOUND` | No such record, or outside the caller's scope; unknown route | `{ "code": "NOT_FOUND", "message": "Company not found" }` |
| 409 | `CONFLICT` | Duplicate (email already registered, company website already used, contact email already at that company); a Sales Manager with a team changing role | see below |
| 429 | `RATE_LIMITED` | Too many failed logins (10 per 15 min per IP) or tracking events (120 per min per IP) | `{ "code": "RATE_LIMITED", "message": "Too many failed login attempts. Please try again in 15 minutes." }` |
| 500 | `INTERNAL_ERROR` | Unexpected server error; no stack trace is ever sent | `{ "code": "INTERNAL_ERROR", "message": "Something went wrong. Please try again later." }` |

```json
// 400 — POST /api/companies with { "name": "X" }
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "location": "body", "field": "name", "message": "must be at least 2 characters" },
      { "location": "body", "field": "website", "message": "is required" }
    ]
  }
}

// 409 — POST /api/auth/register with an email that exists
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "An account with this email already exists",
    "details": [{ "field": "email", "message": "is already registered" }]
  }
}
```

Each endpoint below lists the errors it can return besides `500`. Every endpoint that needs a token can also return `401`.

---

## 3. Health

### `GET /api/health`
Public. Liveness check for local use and the host (Task 13).

```json
{ "success": true, "data": { "status": "ok", "database": "connected", "uptimeSeconds": 23 } }
```

---

## 4. Auth

### `POST /api/auth/register`
Public. Creates a **Sales Rep** account (roles are only given by an Admin) and signs it in.

| Body | Rules |
|---|---|
| `name` | string, 2–100 |
| `email` | valid email, ≤ 254; stored lower-case |
| `password` | 8–72 characters, at least one letter and one number |

`201`:
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs…",
    "user": { "_id": "6b1a…", "name": "Nikita Rao", "email": "nikita@marketpulse.test", "phone": null, "role": "sales_rep", "manager": null, "isActive": true, "createdAt": "…", "updatedAt": "…" }
  }
}
```
Errors: `400` (invalid field, or any extra field such as `role`), `409` (email registered).

### `POST /api/auth/login`
Public, rate-limited (10 failed attempts per 15 minutes per IP; successful logins do not count).

| Body | Rules |
|---|---|
| `email` | valid email |
| `password` | string, 1–200 (no policy, so old passwords still work) |

`200`: same shape as register. Errors: `400`, `401` (`Invalid email or password` — the same for an unknown email and a wrong password), `403` (`This account has been deactivated`, only after the correct password), `429`.

### `GET /api/auth/me`
All. The signed-in user.
```json
{ "success": true, "data": { "_id": "6b1a…", "name": "Admin User", "email": "admin@marketpulse.test", "phone": null, "role": "admin", "manager": null, "isActive": true, "createdAt": "…", "updatedAt": "…" } }
```

### `PUT /api/auth/password`
All. Changes the password and returns a new token; tokens issued before stop working.

| Body | Rules |
|---|---|
| `currentPassword` | required |
| `newPassword` | password rules above; must differ from the current one |

`200`: `{ "token": "…", "user": { … } }`. Errors: `400` (incl. `currentPassword`: "is incorrect").

---

## 5. Users

### `GET /api/users`
A, SM. Admins see everyone; a Sales Manager sees the reps in their team.

| Query | Values |
|---|---|
| `role` | `admin`, `sales_manager`, `sales_rep`, `marketing_manager` |
| `isActive` | `true`, `false` |
| `sort` | `name`, `email`, `createdAt` (± ); default `name` |
| `page`, `limit` | see §1 |

```json
{
  "success": true,
  "data": [{ "_id": "6b1a…", "name": "Admin User", "email": "admin@marketpulse.test", "phone": null, "role": "admin", "manager": null, "isActive": true, "createdAt": "…", "updatedAt": "…" }],
  "meta": { "page": 1, "limit": 2, "total": 6, "totalPages": 3 }
}
```
Errors: `400`, `403` (SR, MM).

### `POST /api/users`
A. Creates a user with any role.

| Body | Rules |
|---|---|
| `name`, `email`, `password` | as for register |
| `role` | one of the four roles |
| `manager` | optional id of an active Sales Manager, only for a Sales Rep; or `null` |
| `phone` | optional; `+`, digits, spaces, `()-`, 6–20 characters; or `null` |

`201`: the user. Errors: `400`, `403`, `409` (`A user with this email already exists`).

### `PUT /api/users/me`
All. Edits your own `name` and/or `phone` (at least one). `200`: the user. Errors: `400` (incl. `role`, `isActive` or any other field).

### `GET /api/users/:id`
A. `200`: the user. Errors: `400` (id), `403`, `404`.

### `PUT /api/users/:id`
A. Any of `name`, `phone`, `role`, `manager`, `isActive` (at least one). Deactivating signs the user out everywhere. `200`: the user. Errors: `400` (incl. an Admin demoting or deactivating themselves), `403`, `404`, `409` (a Sales Manager who still has a team changing role).

### `DELETE /api/users/:id`
A. Deactivates the user (`isActive: false`); nothing is deleted, so their records keep their owner. `200`: the user. Errors: `400` (yourself), `403`, `404`.

---

## 6. Companies

A company: `name`, `website`, `domain` (from the website), `industry`, `location`, `employeeCount`, `size` (`Small` < 50, `Medium` < 250, `Large`; from the employee count), `annualRevenue` (₹), `status` (`Prospect`, `Customer`, `Inactive`), `assignedTo`, `intentScore` (0–100), `intentLevel` (`Low`, `Medium`, `High`), `lastActivityAt`. Size, domain and the intent fields are set by the server.

### `GET /api/companies`
All (scoped).

| Query | Values |
|---|---|
| `search` | case-insensitive name prefix, ≤ 100 |
| `industry`, `location` | exact value (from `/companies/filters`) |
| `size` | `Small`, `Medium`, `Large` |
| `status` | `Prospect`, `Customer`, `Inactive` |
| `intentLevel` | `Low`, `Medium`, `High` |
| `assignedTo` | user id |
| `sort` | `intentScore`, `annualRevenue`, `name`, `createdAt` (±); default `-intentScore` |

```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "name": "Evergreen Traders", "website": "https://www.evergreen-traders.example",
    "domain": "evergreen-traders.example", "industry": "Jewellery", "location": "Delhi",
    "employeeCount": 300, "size": "Large", "annualRevenue": 720000000, "status": "Inactive",
    "intentScore": 100, "intentLevel": "High", "lastActivityAt": "2026-12-07T00:19:55.419Z",
    "assignedTo": { "_id": "6b1a…", "name": "Rahul Verma", "email": "rahul@marketpulse.test" },
    "createdAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 30, "totalPages": 2 }
}
```
Errors: `400`.

### `GET /api/companies/filters`
All (scoped). Distinct values for the filter dropdowns.
```json
{ "success": true, "data": { "industries": ["Healthcare", "IT Services", "Jewellery"], "locations": ["Bengaluru", "Delhi"] } }
```

### `POST /api/companies`
A, SM.

| Body | Rules |
|---|---|
| `name` | 2–150 |
| `website` | a website or domain, ≤ 300; must not already be used by another company |
| `industry`, `location` | 2–100 |
| `employeeCount` | whole number ≥ 0 |
| `annualRevenue` | number ≥ 0 |
| `status` | optional, default `Prospect` |
| `assignedTo` | optional active Sales Rep id, or `null` |

`201`: the company. Errors: `400` (incl. `intentScore`, `size`, `domain`; `assignedTo` not an active rep), `403`, `409` (`A company with this website domain already exists`).

### `GET /api/companies/:id`
All (scoped). The company plus `intentBreakdown` — for each scoring event type, `{ count, weight, points }`:
```json
"intentBreakdown": { "homepage_visit": { "count": 2, "weight": 5, "points": 10 }, "pricing_page_visit": { "count": 1, "weight": 20, "points": 20 } }
```
Errors: `400`, `404`.

### `PUT /api/companies/:id`
A, SM. Any company field from `POST` (at least one). `200`: the company. Errors: `400`, `403`, `404`, `409`.

### `DELETE /api/companies/:id`
A. Archives the company (hidden from lists, campaigns and the dashboard; nothing is deleted). `200`: the company with `isArchived: true`. Errors: `400`, `403`, `404`.

---

## 7. Contacts

### `GET /api/contacts`
All (scoped).

| Query | Values |
|---|---|
| `companyId` | company id |
| `search` | case-insensitive prefix of the first name, last name or email, ≤ 100 |
| `sort` | `lastName`, `firstName`, `createdAt` (±); default `lastName` |

```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "firstName": "Priya", "lastName": "Nair", "email": "priya.nair0@evergreen-traders.example",
    "phone": "+91 9817270266", "designation": "Marketing Lead",
    "company": { "_id": "6b1a…", "name": "Evergreen Traders", "domain": "evergreen-traders.example" },
    "createdAt": "…", "updatedAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 4, "totalPages": 1 }
}
```

### `POST /api/contacts`
A, SM, SR (a rep only for their own companies).

| Body | Rules |
|---|---|
| `firstName`, `lastName` | 1–60 |
| `email` | valid email |
| `phone` | optional phone, or `null` |
| `designation` | optional, ≤ 100, or `null` |
| `company` | company id in the caller's scope |

`201`: the contact. Errors: `400` (incl. `company`: "must be an active company you can access"), `403` (MM), `409` (email already at that company).

### `GET /api/contacts/:id`
All (scoped). Errors: `400`, `404`.

### `PUT /api/contacts/:id`
A, SM, SR. Any of `firstName`, `lastName`, `email`, `phone`, `designation`; the company cannot change. Errors: `400`, `403`, `404`, `409`.

### `DELETE /api/contacts/:id`
A, SM. Deletes the contact; leads that named it keep going with `contact: null`. `200`: `{ "_id": "6b1a…" }`. Errors: `400`, `403`, `404`.

---

## 8. Leads

Seven statuses: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`. Moving to `Converted` sets `convertedAt`; leaving it clears it. Marketing Managers have no access (`403`).

### `GET /api/leads`
A, SM, SR (scoped).

| Query | Values |
|---|---|
| `status` | one of the seven |
| `assignedTo` | user id, or `unassigned` |
| `companyId` | company id |
| `sort` | `createdAt`, `estimatedValue`, `nextFollowUpAt`, `title` (±); default `-createdAt` |

```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "title": "Jewellery solution for Blue Lotus Jewels",
    "company": { "_id": "6b1a…", "name": "Blue Lotus Jewels", "domain": "blue-lotus-jewels.example" },
    "contact": { "_id": "6b1a…", "firstName": "Asha", "lastName": "Shah", "email": "asha.shah0@blue-lotus-jewels.example" },
    "assignedTo": { "_id": "6b1a…", "name": "Sneha Pillai", "email": "sneha@marketpulse.test" },
    "status": "Contacted", "estimatedValue": 2450000, "source": "manual",
    "nextFollowUpAt": "2026-12-19T14:13:55.419Z", "convertedAt": null, "createdAt": "…", "updatedAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 40, "totalPages": 2 }
}
```

### `POST /api/leads`
A, SM, SR.

| Body | Rules |
|---|---|
| `title` | 2–150 |
| `company` | company id in scope (a rep: one of their companies) |
| `estimatedValue` | number ≥ 0 (₹) |
| `contact` | optional contact id of the same company, or `null` |
| `assignedTo` | optional: A any active rep; SM a rep in their team; a rep's own lead is always theirs |
| `status` | optional, default `New` |
| `nextFollowUpAt` | optional date, or `null` |

`201`: the lead. The new owner is notified (`lead_assigned`); an unassigned lead notifies every Sales Manager. Errors: `400` (incl. `source`, `convertedAt`, `notes`; a company, contact or assignee you may not use), `403` (MM).

### `GET /api/leads/:id`
A, SM, SR (scoped). The lead with its contact's phone and designation and its `notes`:
```json
"notes": [{ "_id": "6b1a…", "text": "Asked for a demo next week.", "author": { "_id": "6b1a…", "name": "Sneha Pillai" }, "createdAt": "…" }]
```
Errors: `400`, `404`.

### `PUT /api/leads/:id`
A, SM, SR. Any of `title`, `contact`, `assignedTo`, `status`, `estimatedValue`, `nextFollowUpAt` (at least one); the company cannot change. A status change notifies the rep and their manager (never the person who made it). Errors: `400`, `404`.

### `DELETE /api/leads/:id`
A, SM. `200`: `{ "_id": "6b1a…" }`. Errors: `400`, `403` (SR), `404`.

### `POST /api/leads/:id/notes`
A, SM, SR. Body `{ "text": "…" }` (1–2000). `201`: the lead with the new note last. Errors: `400`, `404`.

---

## 9. Activities (tracking)

### `POST /api/activities`
Public with `X-Site-Key`; rate-limited (120 per minute per IP). Records one website event from the demo site's tracker. The company is found from `domain` (or the visitor's earlier identification); the server sets the time, adds `repeat_visit` for a returning visitor's new session, and recalculates the intent score.

| Body | Rules |
|---|---|
| `eventId`, `visitorId`, `sessionId` | UUIDs; a repeated `eventId` is ignored |
| `eventType` | `homepage_visit`, `product_page_visit`, `pricing_page_visit`, `brochure_download`, `contact_form_submission`, `page_view` (`repeat_visit` is server-only) |
| `page` | optional path, ≤ 500 |
| `domain` | optional website or domain the visitor belongs to |
| `metadata` | page events: optional `{ title, referrer, file }`; `contact_form_submission`: `{ name, email, phone?, companyName?, message? }` (creates or updates the contact and a lead) |

`201`: `{ "eventId": "41f9…", "duplicate": false }`; a repeat → `200` with `"duplicate": true`. Errors: `400` (incl. `occurredAt`, `company`, `repeat_visit`), `401` (`A valid site key is required`), `429`.

### `POST /api/activities/identify`
Public with `X-Site-Key`; rate-limited. Links a visitor's earlier anonymous events to a company. Body `{ "visitorId": "<uuid>", "domain": "abc-jewels.example" }`. `200`: `{ "identified": true, "updated": 3 }` (`identified: false` when no company has that domain). Errors: `400`, `401`, `429`.

### `GET /api/activities`
All (scoped). The activity timeline, newest first.

| Query | Values |
|---|---|
| `companyId` | company id |
| `eventType` | any event type, `repeat_visit` included |
| `from`, `to` | dates; `to` must not be before `from` |

```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "eventId": "41f9…", "eventType": "brochure_download", "page": "/product.html",
    "company": { "_id": "6b1a…", "name": "Evergreen Traders", "domain": "evergreen-traders.example" },
    "occurredAt": "2026-12-07T00:19:55.419Z", "metadata": {}, "createdAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 10, "totalPages": 1 }
}
```
Errors: `400` (incl. unknown query parameters).

---

## 10. Campaigns

Statuses: `Draft`, `Active`, `Completed`. Only the campaign's **creator or an Admin** may change it or its companies (other Marketing Managers → `403`). Sales Reps have no access (`403`).

### `GET /api/campaigns`
A, SM, MM. Query: `status`, `page`, `limit` (others → `400`). Newest start date first; each item adds `targetedCompanies`.
```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "name": "Healthcare in Bengaluru", "status": "Draft",
    "targetIndustries": ["Healthcare"], "targetLocations": ["Bengaluru"], "targetSizes": [], "minIntentScore": 0,
    "startDate": "2027-01-09T00:00:00.000Z", "endDate": "2027-04-09T00:00:00.000Z", "targetConversions": null,
    "createdBy": { "_id": "6b1a…", "name": "Farhan Ali", "email": "farhan@marketpulse.test" },
    "targetedCompanies": 0, "createdAt": "…", "updatedAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 }
}
```

### `POST /api/campaigns`
A, MM.

| Body | Rules |
|---|---|
| `name` | 2–150 |
| `startDate`, `endDate` | `YYYY-MM-DD`; end not before start; the end date counts as a whole day |
| `description` | optional, ≤ 2000 |
| `targetIndustries`, `targetLocations` | optional lists (≤ 20 values each, duplicates dropped) |
| `targetSizes` | optional list of `Small`, `Medium`, `Large` |
| `minIntentScore` | optional whole number 0–100 |
| `status` | optional, default `Draft` |
| `targetConversions` | optional whole number ≥ 1 (converted leads aimed for, Q-05), or `null` |

`201`: the campaign. Errors: `400` (incl. `createdBy`), `403`.

### `GET /api/campaigns/:id`
A, SM, MM. The campaign plus `canEdit` and `analytics`:
```json
"canEdit": true,
"analytics": {
  "targetedCompanies": 10, "contactsTargeted": 31, "enquiries": 6, "convertedLeads": 3, "companiesConverted": 2,
  "conversionRate": 20, "targetConversions": 3, "targetReached": true,
  "window": { "from": "…", "to": "…" },
  "trend": [{ "week": "2026-11-30", "enquiries": 2, "conversions": 1 }]
}
```
Enquiries and converted leads count only inside the campaign dates; conversion rate = companies with a converted lead ÷ targeted companies (A-05). Errors: `400`, `403`, `404`.

### `PUT /api/campaigns/:id`
A, MM (creator or Admin). Any field from `POST` (at least one). Reaching the target notifies the creator once. Errors: `400`, `403`, `404`.

### `DELETE /api/campaigns/:id`
A, MM (creator or Admin). Archives the campaign. `200`: the campaign. Errors: `400`, `403`, `404`.

### `GET /api/campaigns/:id/matching-companies`
A, MM. Companies that meet every non-empty criterion (archived excluded), each with `alreadyAdded`. Query: `page`, `limit`. Errors: `400`, `403`, `404`.

### `GET /api/campaigns/:id/accounts`
A, SM, MM. The campaign's companies (`company`, `addedBy`, `createdAt`). Query: `page`, `limit`. Errors: `400`, `403`, `404`.

### `POST /api/campaigns/:id/accounts`
A, MM (creator or Admin). Body `{ "companyIds": ["…"] }` (1–100 ids; adding a company twice keeps one). `200`: `{ "added": 3, "alreadyAdded": 1 }`. Errors: `400`, `403`, `404`.

### `DELETE /api/campaigns/:id/accounts/:companyId`
A, MM (creator or Admin). `200`: `{ "removed": true }`. Errors: `400`, `403`, `404`.

---

## 11. Tasks

Statuses: `Pending`, `In Progress`, `Completed`, `Overdue`. `Overdue` is set only by the reminder job (every 15 minutes) and cannot be sent.

### `GET /api/tasks`
All (scoped: own tasks; SM also their team's; A all).

| Query | Values |
|---|---|
| `view` | `pending` (Pending / In Progress, not yet due), `overdue` (Overdue, or open and past due), `completed` |
| `status` | one of the four |
| `assignedTo` | user id |
| `sort` | `dueDate`, `createdAt`, `completedAt` (±); default `dueDate` |

```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "title": "Send proposal", "description": "Regarding: Retail solution for Crescent Traders",
    "status": "Pending", "dueDate": "2026-12-12T10:00:00.000Z", "completedAt": null,
    "assignedTo": { "_id": "6b1a…", "name": "Sneha Pillai", "email": "sneha@marketpulse.test", "role": "sales_rep" },
    "createdBy": { "_id": "6b1a…", "name": "Meera Kulkarni" },
    "company": { "_id": "6b1a…", "name": "Crescent Traders", "domain": "crescent-traders.example" },
    "lead": { "_id": "6b1a…", "title": "Retail solution for Crescent Traders", "status": "Qualified" },
    "createdAt": "…", "updatedAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 15, "totalPages": 1 }
}
```

### `POST /api/tasks`
All.

| Body | Rules |
|---|---|
| `title` | 2–150 |
| `dueDate` | ISO date-time with a time zone (`2026-12-12T10:00:00.000Z`) |
| `description` | optional, ≤ 2000 |
| `status` | optional `Pending`, `In Progress`, `Completed` |
| `assignedTo` | optional; default yourself. SR and MM: only yourself; SM: yourself or a rep in your team; A: any active user |
| `company`, `lead` | optional ids in your scope, or `null`; a lead brings its company |

`201`: the task. Errors: `400` (incl. `createdBy`, `completedAt`, `Overdue`; an assignee, company or lead you may not use).

### `GET /api/tasks/:id`
All (scoped). Errors: `400`, `404`.

### `PUT /api/tasks/:id`
All (scoped). Any of `title`, `description`, `dueDate`, `status`, `assignedTo`, `company`, `lead`. `Completed` sets `completedAt`; moving an overdue task's due date into the future makes it `Pending` again. Errors: `400`, `404`.

### `DELETE /api/tasks/:id`
The task's creator, A or SM (scoped). `200`: `{ "_id": "6b1a…" }`. Errors: `400`, `403`, `404`.

---

## 12. Notifications

Created by the server for five events: `high_intent_company`, `lead_assigned`, `task_due_soon`, `lead_status_changed`, `campaign_target_reached`. Each user sees only their own.

### `GET /api/notifications`
All. Newest first. Query: `unread=true` (unread only), `page`, `limit`. `meta.unreadCount` counts all unread.
```json
{
  "success": true,
  "data": [{
    "_id": "6b1a…", "recipient": "6b1a…", "type": "task_due_soon", "title": "Task due soon",
    "message": "\"Follow-up call\" is due within 24 hours.", "entityType": "task", "entityId": "6b1a…",
    "read": false, "readAt": null, "createdAt": "…", "updatedAt": "…"
  }],
  "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1, "unreadCount": 2 }
}
```

### `PATCH /api/notifications/:id/read`
All (own). `200`: the notification with `read: true` and `readAt`. Errors: `400`, `404` (not yours).

### `PATCH /api/notifications/read-all`
All. `200`: `{ "updated": 2 }`.

---

## 13. Analytics

### `GET /api/analytics/dashboard`
All. Metrics and chart series for the caller's scope (aggregation pipelines). Widgets a role does not get are left out: SR — no campaign widgets and no rep comparison; MM — no lead widgets.

| `metrics` | Meaning |
|---|---|
| `totalCompanies`, `totalContacts`, `totalLeads` | counts in scope |
| `highIntentAccounts` | companies with intent level High |
| `activeCampaigns` | Active, not archived |
| `convertedLeads`, `conversionRate` | converted ÷ total × 100, one decimal (A-03) |
| `revenuePipeline` | `estimatedValue` of leads not Converted or Lost, ₹ (A-06) |

| `charts` | Items |
|---|---|
| `leadsByStatus` | all seven `{ status, count }`, zeros included |
| `monthlyLeads` | last 12 UTC months `{ month: "2026-01", count }`, empty months 0 |
| `companiesByIndustry` | top 8 `{ industry, count }`, the rest as `Other` |
| `highIntentCompanies` | top 10 High `{ _id, name, industry, intentScore, intentLevel }` |
| `campaignPerformance` | latest 6 Active/Completed `{ _id, name, status, targetedCompanies, enquiries, convertedLeads, conversionRate, targetConversions }` |
| `repPerformance` | `{ _id, name, totalLeads, convertedLeads, conversionRate, pipelineValue }` per rep (A: all, SM: team) |

```json
{
  "success": true,
  "data": {
    "role": "sales_rep",
    "metrics": { "totalCompanies": 9, "totalContacts": 23, "highIntentAccounts": 6, "totalLeads": 12, "convertedLeads": 1, "conversionRate": 8.3, "revenuePipeline": 16650000 },
    "charts": {
      "leadsByStatus": [{ "status": "New", "count": 1 }],
      "monthlyLeads": [{ "month": "2026-01", "count": 1 }],
      "companiesByIndustry": [{ "industry": "Jewellery", "count": 4 }],
      "highIntentCompanies": [{ "_id": "6b1a…", "name": "Blue Lotus Jewels", "industry": "Jewellery", "intentScore": 100, "intentLevel": "High" }]
    }
  }
}
```

---

## 14. Real-time events (Socket.IO)

Same host as the API. Connect with `io(<API origin>, { auth: { token } })`; a missing or invalid token is refused (`connect_error`: `Authentication required` / `Invalid or expired session`). Each socket joins only its user's room.

| Direction | Event | Payload |
|---|---|---|
| server → client | `notification:new` | the notification, as in `GET /api/notifications`; sent after it is saved |
