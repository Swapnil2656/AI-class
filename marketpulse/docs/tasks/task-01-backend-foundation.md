# Task 01: Backend Foundation

**Status:** Done (2026-12-09) · **Phase:** P1 in [implementation.md](../implementation.md#phase-1--backend-foundation) · **Depends on:** Task 00 · **Branch:** `feat/task-01-backend-foundation`

## Objective
A running Express server with validated configuration, database connection, security middleware, the standard response envelope, central error handling, and a test harness — no business modules yet.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §1.6 (request flow), §5.2–§5.3 (envelope, status codes), §5.7–§5.8 (validation, errors), §7.2–§7.4
- `server/package.json` from Task 00

## Requirements
1. `config/env.js` loads and validates environment variables; the server refuses to start if one is missing.
2. `config/db.js` connects with Mongoose and enables `sanitizeFilter`.
3. `utils/ApiError.js`, `utils/apiResponse.js`, `utils/pagination.js` (default 20, max 100), `utils/constants.js` (all enums and score weights).
4. `middleware/validate.js` validates `body`, `params`, `query` with Zod → 400 with field details.
5. `middleware/notFound.js` and `middleware/errorHandler.js` map errors as in architecture §5.8; no stack traces in production.
6. `middleware/rateLimiters.js` with `loginLimiter` and `trackingLimiter`.
7. `app.js`: helmet, CORS allowlist (`CLIENT_URL`, `DEMO_SITE_URL`), JSON limit 100 kb, request logging (not in tests), `GET /api/health`, 404, error handler.
8. `server.js`: connect DB → create HTTP server → listen; graceful shutdown on SIGINT/SIGTERM.
9. Test harness with Jest, Supertest, and mongodb-memory-server.

## Technical constraints
- Express 5 (async errors reach the error handler without wrappers).
- Dependencies limited to those listed in implementation.md P1; anything else needs approval.
- `app.js` must not call `listen` (tests import it).

## Expected files
| Create | Modify |
|---|---|
| `server/src/app.js`, `server.js`, `config/env.js`, `config/db.js`, `utils/ApiError.js`, `utils/apiResponse.js`, `utils/pagination.js`, `utils/constants.js`, `middleware/validate.js`, `middleware/notFound.js`, `middleware/errorHandler.js`, `middleware/rateLimiters.js`, `routes/index.js`, `controllers/health.controller.js`, `utils/logger.js`, `tests/setup/env.js`, `tests/helpers/db.js`, `tests/integration/app.test.js`, `tests/integration/errors.test.js`, `tests/integration/rateLimiters.test.js`, `tests/unit/env.test.js`, `tests/unit/pagination.test.js`, `tests/unit/constants.test.js`, Jest config | `server/package.json` (scripts, dependencies), `server/.env.example` if needed |

## Acceptance criteria
- [ ] `npm run dev` starts and logs a successful DB connection.
- [ ] Missing `JWT_SECRET` → server exits with a clear message.
- [ ] `GET /api/health` → 200 `{ success: true, data: { status: "ok" } }`.
- [ ] Unknown route → 404 error envelope.
- [ ] Invalid input on a test route → 400 with `details`.
- [ ] Duplicate key → 409; bad ObjectId → 400; unexpected error → 500 with a generic message.
- [ ] `npm test` and `npm run lint` pass.

## Testing
- `tests/integration/health.test.js`, `tests/integration/errors.test.js` (use a test-only router to trigger each error type).

## Documentation updates
- [traceability.md](../traceability.md): NFR-01, NFR-02, NFR-03, NFR-06 (pagination part)
- [README.md](../README.md) §10 — verify server commands
- [project-context.md](../project-context.md) Part B

## Out of scope
- Models, authentication, Socket.IO, cron jobs.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
