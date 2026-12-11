# Task 03: Authentication, Authorization and User Management (Backend)

**Status:** Done (2026-12-09) · **Phase:** P3 in [implementation.md](../implementation.md#phase-3--authentication-and-user-management) · **Depends on:** Task 02 · **Branch:** `feat/task-03-auth-users`

## Objective
Secure registration, login, current user, password change, role checks, data-scope helpers, and admin user management APIs.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §1.7, §3.6 (permission matrix), §5.4 Auth and Users, ADR-07, ADR-08
- `server/src/models/User.js`, `middleware/validate.js`, `utils/ApiError.js`

## Requirements
1. `POST /api/auth/register` — creates a `sales_rep`; `role` in the body is rejected; duplicate email → 409; password min 8 with a letter and a number.
2. `POST /api/auth/login` (rate limited) — returns `{ token, user }`; one generic 401 message for wrong password and unknown email; inactive user → 403.
3. `GET /api/auth/me`, `PUT /api/auth/password` (verifies current password, increments `tokenVersion`, returns a new token).
4. `authenticate` middleware: Bearer token → verify → load user → reject missing, inactive, or outdated `tokenVersion` with 401.
5. `authorize(...roles)` middleware → 403.
6. `accessScope.service.js`: `companyScope`, `leadScope`, `contactScope`, `activityScope`, `taskScope`, `teamIds` per the permission matrix.
7. Users API: `GET /api/users` (Admin all; Sales Manager own team), `POST`, `GET /:id`, `PUT /:id`, `DELETE /:id` (deactivate) for Admin; `PUT /api/users/me` (name, phone only).
8. Seed's Admin can log in and manage users.

## Technical constraints
- JWT (`jsonwebtoken`) and `bcrypt` only; no other auth library.
- Token payload: `sub`, `role`, `tv`. Secret and expiry from env.
- `/api/users/me` route declared before `/api/users/:id`.

## Expected files
| Create | Modify |
|---|---|
| `validators/auth.validator.js`, `validators/user.validator.js`, `services/auth.service.js`, `services/user.service.js`, `services/accessScope.service.js`, `controllers/auth.controller.js`, `controllers/user.controller.js`, `routes/auth.routes.js`, `routes/user.routes.js`, `middleware/authenticate.js`, `middleware/authorize.js`, tests | `routes/index.js` |

## Acceptance criteria
- [ ] Registration works; duplicate email → 409; `role: "admin"` → 400; password never in any response.
- [ ] Valid login returns a token; invalid login → 401 with the same message for both cases.
- [ ] No / invalid / expired token → 401; token issued before a password change → 401.
- [ ] Non-admin calling `POST /api/users` → 403.
- [ ] Deactivated user cannot log in or use an existing token.
- [ ] Scope helpers return the right filter for each role (unit tests).
- [ ] Postman requests added for every auth and user endpoint.
- [ ] `npm test` and `npm run lint` pass.

## Testing
- `integration/auth.test.js`, `integration/users.test.js`, `unit/accessScope.test.js`.

## Documentation updates
- [traceability.md](../traceability.md): AUTH-01, 02, 04, 05, 07–11, USER-01
- [architecture.md](../architecture.md) §5.4 — mark implemented auth/user endpoints Approved
- [project-context.md](../project-context.md) Part B

## Out of scope
- Frontend pages (Task 04), refresh tokens, password reset, OAuth, two-factor authentication.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
