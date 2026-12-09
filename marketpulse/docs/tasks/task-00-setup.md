# Task 00: Decisions and Repository Setup

**Status:** Done (2026-12-09) · **Phase:** P0 in [implementation.md](../implementation.md#phase-0--decisions-and-repository-setup) · **Depends on:** — · **Branch:** `feat/task-00-setup`

## Objective
Settle open decisions, produce Milestone 1 planning artefacts, and create an empty but runnable skeleton for `server/`, `client/`, and `demo-site/`.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [decisions.md](../decisions.md) — all Proposed rows and open questions
- [architecture.md](../architecture.md) §2 (folder structure), §7.4 (environment variables)

## Requirements
1. Record answers to Q-01 and Q-02, and approve or change every **Proposed** ADR in [decisions.md](../decisions.md).
2. Create low-fidelity wireframes for Login, Dashboard, Companies list, Company details, Leads, Campaign details, Tasks, Notifications in `docs/wireframes/`.
3. Create `marketpulse/.gitignore` ignoring `node_modules/`, `.env`, `.env.*` (keep `.env.example`), `dist/`, `coverage/`, `.DS_Store`.
4. Initialise `server/` as an ES-module Node project with the empty folder tree from architecture §2.
5. Initialise `client/` with Vite's React template.
6. Create the empty `demo-site/` folder tree.
7. Add `server/.env.example` and `client/.env.example` with every variable from architecture §7.4 and `SEED_DEFAULT_PASSWORD`, placeholder values only.
8. Configure ESLint and Prettier in both apps with the same formatting rules; add `lint` scripts.
9. Fix the Node.js version (e.g. `"engines"` in each `package.json`) and record it in [README.md](../README.md).

## Technical constraints
- No application features in this task.
- Install only: Vite template dependencies, ESLint, Prettier.

## Expected files
| Create | Modify |
|---|---|
| `.gitignore`, `server/package.json`, `server/src/**` (empty folders with `.gitkeep`), `server/.env.example`, `client/**` (Vite template), `client/.env.example`, `demo-site/**` (empty folders), ESLint/Prettier configs, `docs/wireframes/*` | `docs/decisions.md`, `docs/README.md`, `docs/architecture.md` §2 (add `wireframes/`) |

## Acceptance criteria
- [ ] Q-01 and Q-02 answered; every ADR is Approved, Rejected, or still Proposed with a reason.
- [ ] `npm install` succeeds in `server/` and `client/`.
- [ ] `npm run dev` in `client/` shows the Vite starter page.
- [ ] `npm run lint` runs in both apps.
- [ ] `git status` shows no `.env` file and no `node_modules/`.
- [ ] Wireframes exist for the eight listed pages.

## Testing
- Run the commands in the acceptance criteria and record their output.

## Documentation updates
- [decisions.md](../decisions.md) answers and change log
- [README.md](../README.md) §6, §8, §10 — mark verified commands as verified
- [project-context.md](../project-context.md) Part B

## Out of scope
- Any backend or frontend feature code.
- Deployment configuration.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
