# Task 04: Frontend Foundation

**Status:** Done (2026-12-09) · **Phase:** P4 in [implementation.md](../implementation.md#phase-4--frontend-foundation) · **Depends on:** Task 03 · **Branch:** `feat/task-04-frontend-foundation`

## Objective
The React application shell — routing, layouts, auth flow, API client, shared UI components — with working Login, Register, Profile, and User Management pages.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §2 (client tree), §3.7, ADR-03, ADR-04, ADR-11
- Task 03 endpoints in architecture §5.4; wireframes in `docs/wireframes/`

## Requirements
1. `lib/apiClient.js`: Axios with base URL from `VITE_API_URL`, auth header, unwrapped `data`, normalised errors; 401 → clear session and go to `/login`.
2. `lib/queryClient.js` with sensible defaults (no retry on 4xx).
3. `AuthContext` (token, user, login, logout, loading); on reload with a token, call `GET /api/auth/me` before showing protected pages.
4. `ToastContext` for success and error messages.
5. `ProtectedRoute` and `RoleRoute`; route tree for every page in Spec §7 (placeholders for later pages); lazy-loaded pages; 404 page.
6. `AppLayout` with role-filtered sidebar (collapses on mobile), user menu with logout; `AuthLayout`.
7. Reusable UI: `Button`, `Input`, `Select`, `Textarea`, `FormField`, `Modal`, `ConfirmDialog`, `Badge`, `Spinner`, `EmptyState`, `ErrorState`, `PageHeader`.
8. Data components: `DataTable`, `Pagination`, `SearchInput` (debounced), `SortHeader`, `FilterBar`; hooks `useDebounce`, `useQueryParams`.
9. Pages: Login, Register, Profile (edit profile + change password), Users (Admin: list, create/edit, role, deactivate).

## Technical constraints
- Tailwind CSS for styling; no component library unless approved.
- No direct Axios calls from components (use `features/<module>/*.api.js` + hooks).
- Role constants mirrored from the server in `constants/roles.js`.

## Expected files
| Create | Modify |
|---|---|
| `client/src/lib/*`, `context/*`, `routes/*`, `layouts/*`, `components/ui/*`, `components/data/*`, `hooks/*`, `constants/*`, `features/auth/*`, `features/users/*`, `pages/auth/*`, `pages/profile/*`, `pages/users/*`, `pages/NotFoundPage.jsx`, tests | `client/src/main.jsx`, `App.jsx`, `client/package.json`, Tailwind/Vite config |

## Acceptance criteria
- [ ] Seeded user logs in, reloads the page, and stays logged in; logout returns to `/login`.
- [ ] Wrong credentials show the server's message; form fields show validation errors.
- [ ] Each role sees only its menu items; opening a forbidden URL shows an access message.
- [ ] Admin creates a user, changes a role, and deactivates a user.
- [ ] Password change works and requires logging in again on other sessions.
- [ ] Layout works at 375 px width.
- [ ] `npm test` and `npm run lint` pass.

## Testing
- Client tests: `ProtectedRoute`, `RoleRoute`, `LoginPage` validation and error, `DataTable` states, `Pagination`.

## Documentation updates
- [traceability.md](../traceability.md): AUTH-03, 06, 09, 10, 11, USER-01, COMP-11, NFR-07–10
- [README.md](../README.md) §10 — verify client commands
- [project-context.md](../project-context.md) Part B

## Out of scope
- Company, lead, campaign pages (later tasks); Socket.IO (Task 10).

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
