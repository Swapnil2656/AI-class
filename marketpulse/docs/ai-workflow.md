# MarketPulse — AI-Assisted Development Workflow

> How we use AI tools on this project, with ready-to-paste prompts filled in for MarketPulse.
> Tool-neutral: "planning assistant" = a chat AI such as ChatGPT; "coding agent" = an agent with
> repository access such as Codex.

---

## 1. Who does what

| Stage | Tool | Does |
|---|---|---|
| 1. Plan | Planning assistant (dedicated MarketPulse conversation) | Clarifies requirements, writes the task spec, prepares the agent prompt |
| 2. Execute | Coding agent | Inspects files, writes code and tests, runs commands, reports results |
| 3. Review | Planning assistant + developer | Reviews diff and real test output, finds gaps, plans the next task |

The developer stays responsible for every change: read the diff, run the tests, understand the code.

## 2. The cycle

**Context → Alignment → Execution → Evaluation → Improvement**

| Step | What happens | Files used |
|---|---|---|
| Context | Give the AI the project facts | [project-context.md](./project-context.md), [README.md](./README.md) |
| Alignment | AI summarises its understanding, lists missing information, proposes the plan; we agree before coding | [architecture.md](./architecture.md), [decisions.md](./decisions.md), [implementation.md](./implementation.md) |
| Execution | One task at a time, from its spec | [tasks/](./tasks/), [AGENTS.md](./AGENTS.md) |
| Evaluation | Check the agent's work against acceptance criteria with real evidence | `git diff`, test output, [traceability.md](./traceability.md) |
| Improvement | Fix issues, update docs and decisions, adjust the plan | all of the above |

## 3. Per-task loop

**Before**
- [ ] Task spec in `docs/tasks/` is complete: objective, requirements, constraints, acceptance criteria, out of scope.
- [ ] Open questions the task depends on are answered in [decisions.md](./decisions.md).
- [ ] Git checkpoint taken (§5).

**During**
- [ ] Agent inspects relevant files and states its plan before editing.
- [ ] New dependencies are approved before installing (§6).
- [ ] Changes stay minimal and inside the task's scope.

**After**
- [ ] `git diff` read in full.
- [ ] Tests and lint run; actual output seen.
- [ ] Feature exercised in the running app; console and server logs checked.
- [ ] Agent report reviewed with the planning assistant (§4.4).
- [ ] Issues fixed; docs updated (task status, traceability, project-context Part B).
- [ ] Verified changes committed to `main` and pushed (D-03 revised).

## 4. Prompts

### 4.1 Master prompt — start of the planning conversation

```
AI-Assisted Software Development — Project Initialization (MarketPulse)

You are my Senior Software Architect, Technical Mentor and Code Reviewer for MarketPulse,
a MERN B2B sales and marketing intelligence platform I am building for an assessment.
Project context, architecture, decisions and the build plan are attached
(project-context.md, architecture.md, decisions.md, implementation.md).

Your responsibilities:
- Help me understand requirements before implementation and break work into small tasks.
- Prepare precise instructions for my coding agent; do not write implementation code
  unless I ask.
- Review the agent's reports, diffs and test output; find bugs, security issues and
  architectural inconsistencies.
- Help me understand the code so I can explain it in my interview.

Rules:
1. Never invent requirements, libraries, APIs or database features.
2. Label everything as Verified, Assumption, Recommendation or Unknown.
3. Ask when missing information affects the implementation.
4. Never treat "done" in an agent report as proof; ask for the diff and real test output.
5. Prefer the documented architecture; do not add dependencies or complexity without reason.
6. Be concise; do not repeat what the attached documents already say.

First task: summarise your understanding of MarketPulse, list missing information,
and confirm the next task from implementation.md. Do not write code yet.
```

### 4.2 Repository inspection — coding agent, read-only

```
Read marketpulse/docs/AGENTS.md first and follow it.

Inspect the marketpulse/ folder WITHOUT modifying any files or installing packages.

Report:
1. Folder structure of client/, server/, demo-site/ (what exists today).
2. Frameworks, libraries and versions in each package.json.
3. Existing API routes, models, middleware and services.
4. Authentication and authorization as implemented.
5. Reusable components, hooks and utilities.
6. Test setup and current test results (only if tests can run without changes).
7. Differences between the code and docs/architecture.md.
8. Potential issues and missing information.

Label each finding Verified or Assumption. Do not recommend new libraries.
```

### 4.3 Implementation — coding agent

Replace `NN` and the title. Everything task-specific is already in the task file, so the prompt stays short.

```
# Task NN: <title>

Read first, in this order:
1. marketpulse/docs/AGENTS.md — follow it for the whole task
2. marketpulse/docs/project-context.md
3. marketpulse/docs/tasks/task-NN-<name>.md — this is the scope
4. The architecture.md sections the task file lists

Then, before editing anything:
- Inspect the files the task touches and search for existing implementations.
- Reply with your plan: files to create/modify, any dependency to add (with reason),
  and assumptions. Wait for my approval.

After approval:
- Work on `main`; commit and push when the task is verified (no PR).
- Make the smallest change that meets every acceptance criterion.
- Write the tests the task file lists; run lint and tests; exercise the feature.
- Update the docs the task file lists.
- Finish with the completion report from AGENTS.md §8.

Do not claim a test passed unless you ran it and saw it pass.
```

### 4.4 Review an agent report — planning assistant

```
Review this coding-agent result for Task NN. Task spec, agent report, git diff and test
output are below.

1. Which requirements and acceptance criteria are met, missing, or unverified?
2. Bugs, security issues (auth, RBAC scope, validation, secrets) and missing edge cases —
   each with severity and evidence from the diff.
3. Violations of architecture.md §8 or AGENTS.md.
4. Are the tests enough to prove the acceptance criteria? What is untested?
5. Assumptions that still need verification.
Then propose the next action. Do not rewrite the code.
```

### 4.5 Self-review — coding agent

```
Act as a senior engineer reviewing your own change for Task NN. Do not change any code.
List logical bugs, security problems, missing edge cases, performance concerns and
violations of docs/architecture.md §8, each with severity and the file:line evidence.
```

### 4.6 Debugging — either tool

```
Something is failing. Do not change any code yet.

Exact error message: <paste>
Steps to reproduce: <list>
Expected behaviour: <describe>
Actual behaviour: <describe>
Recent changes: <diff or summary>

Identify the most likely root cause, show the evidence, and say how to confirm it.
Propose the smallest fix only after that.
```

### 4.7 Context summary — long conversations

When a conversation gets long, ask the planning assistant to update **Part B of [project-context.md](./project-context.md)** in that exact format, then start a new conversation with the master prompt plus the updated file. A summary does not replace the code or the docs.

## 5. Git checkpoints

Before each task:

```bash
git status
```
```bash
git switch main && git pull
```
```bash
git switch -c feat/task-NN-<name>
```

After the agent finishes:

```bash
git diff
```
```bash
git add -p
```
```bash
git commit -m "feat(<scope>): <summary>"
```

- `git add -p` does **not** pick up new files — add them by name (`git add path/to/file`).
- `git restore <file>` permanently discards uncommitted edits to that file. Use it only when you are sure.

## 6. Before installing any package

- [ ] Exact name and spelling checked on npmjs.com
- [ ] Publisher and source repository look legitimate
- [ ] Official documentation exists
- [ ] Recently maintained
- [ ] Nothing already in the project does the job
- [ ] Listed in the task's completion report with its reason

## 7. Verification checklist

A response from an AI is not proof that software works.

- [ ] App starts without errors (server and client)
- [ ] Unit and integration tests run and pass
- [ ] API responses checked (Postman): success and error cases, status codes, response shape
- [ ] Browser console and server logs have no errors
- [ ] Database records are what you expect (MongoDB Compass or shell)
- [ ] Edge cases tried: empty input, wrong role, wrong ID, duplicate data
- [ ] Each acceptance criterion marked Met only with evidence

## 8. Protecting sensitive data

- Never paste real passwords, API keys, connection strings, or personal data into prompts.
- Secrets live only in `.env`; `.env` is in `.gitignore`; only `.env.example` with placeholders is committed.
- If a secret is ever committed or pasted, rotate it immediately.
