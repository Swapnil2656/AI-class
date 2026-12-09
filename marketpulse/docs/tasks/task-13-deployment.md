# Task 13: Deployment and Final Demo

**Status:** Not started · **Phase:** P13 in [implementation.md](../implementation.md#phase-13--deployment-and-demo) · **Depends on:** Task 12 · **Branch:** `feat/task-13-deployment`

## Objective
Deploy the client, server, and demo site, verify the full workflow on the live URLs, and complete the submission package (Spec §15).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) ADR-14, §7.4 (environment variables)
- [decisions.md](../decisions.md) Q-03 (hosting) — must be answered first

## Requirements
1. MongoDB Atlas production cluster with a least-privilege database user and network access for the server host.
2. Server on a persistent Node host with all environment variables set and `NODE_ENV=production`; `/api/health` used as the health check.
3. Client built and hosted with production `VITE_API_URL` and `VITE_SOCKET_URL`; client-side routes fall back to `index.html`.
4. Demo site hosted; `config.js` points to the production API.
5. CORS allowlist includes the production client and demo-site URLs.
6. Demo data seeded once on production through an explicit, separate command (the normal seed still refuses to run in production).
7. Smoke test of the Spec §17 workflow on the live URLs (see implementation.md Phase 13 steps 1–9).
8. [README.md](../README.md) completed: features, setup, environment variables, scripts, demo login emails (passwords shared privately), screenshots, live URLs.
9. Presentation and demo video following the Spec §17 workflow.

## Technical constraints
- No secrets in the repository or in the client bundle.
- Configuration through the hosts' environment settings only.

## Expected files
| Create | Modify |
|---|---|
| `docs/screenshots/*`, host configuration files if the chosen host needs them (e.g. SPA rewrite rule) | `docs/README.md`, `server/package.json` (production seed command), `demo-site/js/config.js` |

## Acceptance criteria
- [ ] All three apps reachable over HTTPS.
- [ ] Every smoke-test step passes on the live URLs, including a live notification.
- [ ] No CORS or mixed-content errors in the browser console.
- [ ] Every item in [implementation.md §6](../implementation.md#6-deliverables-checklist) is complete.

## Testing
- Manual smoke test with results recorded in the completion report.

## Documentation updates
- [README.md](../README.md) — final
- [decisions.md](../decisions.md) Q-03, ADR-14
- [traceability.md](../traceability.md) — deliverable status
- [project-context.md](../project-context.md) Part B

## Out of scope
- Custom domains, CI/CD pipelines, scaling beyond one server instance.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
