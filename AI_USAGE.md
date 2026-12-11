# AI Usage

AI assistance was used throughout this project. The assistant was Claude, used through Claude Code (an AI coding agent that reads and edits the repository and runs commands). This file describes that use as it actually happened. Back to [README.md](README.md).

## How AI was used

The work was split into numbered tasks. For each task the developer gave Claude Code a written brief with the goal, rules and acceptance criteria, Claude Code inspected the repository and made the changes, and the developer reviewed the result before the next task started. The project's [CLAUDE.md](CLAUDE.md) records the working rules given to the assistant (commit identity, no push without an explicit request, run build and lint before committing, wait for approval before starting the next task).

| Phase | AI-assisted work |
| --- | --- |
| Planning | Breaking the system into tasks (frontend UI, schema and setup APIs, payments and reversals, reports, integration, end-to-end verification, documentation). |
| Implementation | Writing the React/TypeScript frontend (dashboard, setup, admission, student ledger, daily collection, dues pages), the ASP.NET Core API, the EF Core entity configurations and migrations, the fee calculator, the per-student locking and receipt allocation, and the report queries. |
| Debugging | Investigating failures found by tests or manual runs, for example making the branch list retry after a backend outage so the top-bar menu recovers without a refresh. |
| Testing | Writing the xUnit unit and PostgreSQL integration tests, including concurrency tests and test-only database triggers that force a failure mid-transaction. |
| Documentation | Drafting this README, `DECISIONS.md` and this file from the code, and checking commands, environment variable names and endpoint paths against the source. |

## How generated code and suggestions were reviewed

- Each task ended with a stop for the developer's approval before the next one began, so the work was reviewed task by task rather than as one large change.
- Claude Code was instructed to inspect the existing code before editing and not to invent behavior; documentation was written from the code and checked against it.
- Changes were committed in small, task-scoped commits (see `git log`) under the developer's own Git identity.
- Before committing, the project rules require `npm run build` and `npm run lint` to pass.

I cannot see from the repository exactly how closely the developer read each diff, so this file does not claim a specific line-by-line review. The developer should add any personal review details here.

## How correctness was checked

1. **Automated backend tests.** The backend has an xUnit suite. The verified run recorded for the project is **132 tests, all passing**. Pure unit tests cover the fee calculator (rounding and allocation). The rest are integration tests that run the real API against a real PostgreSQL database.
2. **PostgreSQL integration tests.** Each run creates a fresh database, applies the migrations and drops it afterwards. Two API instances share one database to model a multi-instance deployment. Tests cover overpayment rejection, receipt number format, uniqueness and no gaps after a failed transaction, concurrent payments and reversals, report day boundaries and branch attribution. Without `SFL_TEST_POSTGRES` these tests are skipped, not passed.
3. **Static frontend checks.** `npm run build` (TypeScript type-check plus Vite build) and `npm run lint`. There are no frontend unit tests.
4. **Real end-to-end verification.** The React frontend was run against the real .NET API and PostgreSQL 16 and exercised through the actual UI workflows; the nginx reverse-proxy example was verified with nginx 1.18 in Docker. This was the earlier "verify full stack" task (commit `411f0c2`).

The documentation task itself did not re-run the 132-test suite, because no .NET SDK was available on the machine where the documentation was written. The README's test result describes the earlier verified run.

## What was manually verified

Real UI workflows were run against the live backend and PostgreSQL during the full-stack verification task, in addition to the automated tests. The exact list of manual steps was not recorded in the repository, so it is not itemized here.

Not verified by anyone: TLS, real hosting, performance under load, and authentication (the app has none).

## Limitations of AI-generated output

- The assistant can state something plausible that is wrong. Behavior was therefore backed by tests and by running the real stack, not by trusting generated explanations.
- Tests written by the same assistant that wrote the code can share its misunderstandings. They prove the code does what the tests describe, not that the business rules were interpreted correctly; the rules should be confirmed against the assignment.
- The immutability of payments and reversals is enforced by the API and by database triggers, not by revoked privileges, so a database owner could still disable the triggers. A generated design can look more protective than it is, so [DECISIONS.md](DECISIONS.md) states this limit explicitly. An earlier version of these docs wrongly said there were no triggers; it was corrected against the migration.
- Redis is registered but unused; this is leftover scaffolding, and the documentation says so rather than describing caching that does not exist.
- The assistant's summaries can be optimistic. Claims in the documentation were checked against code, but reviewers should treat any statement that is not backed by a test or a command as unverified.
