# Task 14: Optional AI Extensions

**Status:** Not started — **optional; start only after Task 13** · **Phase:** P14 in [implementation.md](../implementation.md#phase-14--optional-ai-extensions) · **Depends on:** Task 13 · **Branch:** `feat/task-14-<feature>` (one branch per feature)

## Objective
Add one or more of the optional AI features from Spec §12. Split into a separate task file per chosen feature (e.g. `task-14a-account-summary.md`) before building.

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [implementation.md](../implementation.md) Phase 14 table
- [decisions.md](../decisions.md) Q-10 — which features and which LLM provider

## Requirements (per chosen feature)
| Feature | Spec | Must do |
|---|---|---|
| AI account summary | §12.1 | Summarise a company's profile, intent breakdown, recent activity, and open leads; cache the result with a timestamp; "Generate summary" on Company Details. |
| Natural-language search | §12.3 | Turn a sentence into filters validated by the **existing** companies list schema, then run the normal scoped list. The AI never queries the database directly. |
| AI sales assistant | §12.2 | Rank candidate companies from the rep's own scope and explain why; answer only from data given to it. |
| AI campaign generator | §12.5 | Draft campaign descriptions from criteria; the user edits before saving. |
| Advanced intent scoring | §12.4 | Replace only `intentScoring.calculate` (recency, frequency, company size), keeping the same output shape. |

## Technical constraints
- LLM calls only from the server, under `server/src/services/ai/`; API key in `LLM_API_KEY`.
- Same role and data-scope rules as the rest of the app.
- AI endpoints rate limited per user; input and output length limited.
- Output labelled as AI-generated; the app works normally when the key is missing.
- New endpoints added to architecture §5.4 as Proposed.

## Acceptance criteria (per feature)
- [ ] Works on seeded data and returns only data the user may see.
- [ ] A missing or failing LLM key gives a clear message, not a crash.
- [ ] Tests mock the LLM call; no real API calls in tests.
- [ ] `npm test` and `npm run lint` pass.

## Documentation updates
- [decisions.md](../decisions.md) Q-10 and a new ADR for the LLM provider
- [architecture.md](../architecture.md) §5.4 and §1.9
- [traceability.md](../traceability.md) — add rows for each feature
- [README.md](../README.md) features table

## Out of scope
- Fine-tuning, vector databases, storing prompts with personal data.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
