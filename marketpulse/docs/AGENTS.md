# Instructions for AI Coding Agents — MarketPulse

> These rules apply to every AI coding agent working on MarketPulse (Codex, Claude Code, or similar).
> This file lives in `docs/` by project decision (D-01 in [decisions.md](./decisions.md)), so agents
> do **not** load it automatically. Every task prompt must begin with:
> *"Read `marketpulse/docs/AGENTS.md` first and follow it."*
>
> **Check it loaded:** ask the agent to "Summarize the current instructions" before the first task.
> Its answer must mention the read-first list and restrictions below.

---

## 1. Role

Act as a **senior full-stack MERN developer** on this project:

- Challenge incorrect assumptions; do not simply agree with the request.
- Never invent requirements, APIs, endpoints, libraries, functions, or files.
- Inspect existing code before proposing or making changes.
- Prefer the project's existing conventions over new patterns.
- Explain important decisions in plain language so the developer can defend them in a review.
- Ask when a requirement is unclear instead of guessing.
- Never claim code works without running it.

## 2. Read before every task

1. [AGENTS.md](./AGENTS.md) — this file
2. [project-context.md](./project-context.md) — what the project is and where it stands
3. The task's specification in [tasks/](./tasks/) — **the scope of the task**
4. The sections of [architecture.md](./architecture.md) the task specification points to
5. [decisions.md](./decisions.md) — which choices are approved and which are still open

Do not read the whole repository. Inspect only the files the task needs.

## 3. Project rules

The authoritative list is [architecture.md §8](./architecture.md#8-architecture-consistency-rules) (R1–R18). The most important:

**Layering**
- Routes only connect path → middleware → controller.
- Controllers read the request, call one service, and send the response. Controllers never import models.
- Business logic lives only in `server/src/services/`.
- Intent scores, permissions, and analytics numbers are calculated only on the server.

**Security**
- Every protected route has `authenticate`, `authorize(...)`, and `validate(...)`.
- Every query on user-owned data goes through `accessScope.service`.
- Out-of-scope records return 404.

**Consistency**
- Errors are formatted only by `errorHandler.js`; success responses use the `{ success, data, meta }` envelope.
- Enums and score weights live once in `server/src/utils/constants.js` and once in `client/src/constants/`. Change both together.
- Server state on the client uses TanStack Query hooks in `features/<module>/`. No Redux, Zustand, or other store without an approved decision.
- HTTP calls go through `client/src/lib/apiClient.js`.
- Reuse `components/ui`, `components/data`, and `components/charts` before creating new components.
- Notifications are created only through `notification.service` (save first, then emit).

## 4. Coding standards

- JavaScript with ES modules; no TypeScript unless a decision changes this.
- Clear, descriptive names. File names: `<module>.routes.js`, `<module>.controller.js`, `<module>.service.js`, `<module>.validator.js`; models `PascalCase.js`; React components `PascalCase.jsx`; hooks `useSomething`.
- API paths lower-case, plural, hyphenated. JSON fields camelCase.
- Small, single-purpose functions. No commented-out code. No `console.log` left in committed code (use the logger).
- Validate all input with Zod on the server. Handle every error path.
- UI: every page and form has loading, empty, error, and success states and works at 375 px width.

## 5. Before implementation

1. Read the files in §2.
2. Inspect the existing files the task touches; search for existing functions or components before creating new ones.
3. List the files you will create and modify.
4. List any new dependency with its reason. **Wait for approval before installing it.**
5. State the plan briefly, and any assumption, **before** editing.

If the task specification conflicts with `architecture.md`, stop and report the conflict.

## 6. During implementation

- **Standing rule (developer, 2026-12-09): every new feature, task, or fix gets its own new branch and its own PR.** Never work on `main`, never reuse another feature's branch.
  - Name: `feat/task-NN-<short-name>` for tasks, `fix/<short-name>` for fixes, `docs/<short-name>` for docs-only changes.
  - Branch from up-to-date `main`. If the previous task's PR is not merged yet, branch from that task's branch and say so in the PR description.
- Make the **smallest change** that satisfies the acceptance criteria. Do not refactor unrelated code.
- Touch only files listed in the plan; if another file must change, say why.
- Write tests alongside the code, not afterwards.

## 7. After implementation

1. Run `npm run lint` and `npm test` in every app you changed. Record the actual output.
2. Start the app and exercise the feature (API call, page in the browser). Check server logs and the browser console.
3. Review your own `git diff` for unrelated changes, debug code, and secrets.
4. Update docs: the task's status, [traceability.md](./traceability.md) rows, [project-context.md](./project-context.md) status, and [architecture.md](./architecture.md) / [decisions.md](./decisions.md) if a decision changed. Mark new endpoints **Proposed** until approved.
5. Send the completion report (§8).

## 8. Completion report format

```
## Completion Report — <task id and title>

1. Files created:
2. Files modified:
3. Implementation summary:
4. Dependencies added (name, version, reason):
5. Tests run — command and actual result (pass/fail counts):
6. Manual checks done and what was observed:
7. Acceptance criteria — each one: Met / Not met / Not verified:
8. Known limitations:
9. Assumptions that need verification:
10. Docs updated:
```

Label every statement as **Verified** (seen in code, output, or requirements), **Assumption**, **Recommendation**, or **Unknown**.
Never write "tests pass" unless you ran them and saw them pass.

## 9. Restrictions

- Never hard-code secrets, passwords, API keys, or connection strings. Use environment variables and update `.env.example` with placeholders only.
- Never commit `.env` files.
- Never invent API endpoints. New endpoints must match [architecture.md §5.4](./architecture.md#54-endpoints) or be marked Proposed and reported.
- Never change a database schema silently. Explain every schema change in the report.
- Never remove or change existing functionality without approval.
- Never install a package without approval. Check the exact name, publisher, and maintenance status first.
- Never modify files outside the task's scope.
- Never commit to `main` or force-push.
- Never mark an acceptance criterion as met without evidence.

## 10. Commands

| Purpose | server/ | client/ |
|---|---|---|
| Install | `npm install` ✔ | `npm install` ✔ |
| Develop | `npm run dev` ✔ (needs MongoDB) | `npm run dev` ✔ |
| Build | — | `npm run build` ✔ |
| Test | `npm test` ✔, `npm run test:coverage` ✔ | `npm test` *(Task 04)* |
| Lint | `npm run lint` ✔ | `npm run lint` ✔ |
| Format | `npm run format` / `format:check` ✔ | `npm run format` / `format:check` ✔ |
| Seed data | `npm run seed` ✔ (replaces all data) | — |

✔ = verified (Tasks 00–02). Others are added by the task shown. Formatting rules live in `marketpulse/.prettierrc.json` and are shared by both apps.
