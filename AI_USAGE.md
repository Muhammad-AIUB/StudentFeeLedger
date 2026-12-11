# AI Usage

Back to [README.md](README.md).

## Tool and where it was used

One tool: **Claude** through **Claude Code** (a coding agent that reads and edits the repository and runs commands). It was used for most of the work, in small tasks that each ended with a review before the next began:

- the React/TypeScript frontend (dashboard, setup, admission, student ledger, daily collection, dues);
- the ASP.NET Core API, EF Core entities and migrations, the fee calculator, per-student locking, receipt allocation and the report queries;
- the xUnit unit and PostgreSQL integration tests, including the concurrency tests;
- the README, `DECISIONS.md` and this file.

Rules given to the assistant are in [CLAUDE.md](CLAUDE.md): small task-scoped commits, run build and lint first, no push without an explicit request.

## Where the AI was wrong and how it was caught

1. **Documentation contradicted the code.** The README, `DECISIONS.md` and an earlier version of this file said payments and reversals had no database triggers. The `InitialCreate` migration does add append-only triggers on `payments`, `payment_reversals` and `student_courses`, and a test covers them. Caught in a final audit that compared the docs with the migration; the docs were corrected.
2. **Unverified test claim.** The docs repeated "132 tests passed" from an earlier run that the documentation task never re-ran. The suite was re-run against PostgreSQL 16 in Docker after the last change: 134 tests, 0 skipped (140 after the later `/health` and branch-name index additions).
3. **A requirement was misread.** The docs said an absolute backend URL was unsupported because the backend had no CORS policy, which conflicts with the brief's requirement that the backend URL be configurable. Caught by re-reading the brief against the code; a CORS policy and tests were added.
4. **Frontend bug found by running the app.** The branch list did not recover after a backend outage until the page was refreshed; found in manual testing and fixed with a retry.

## How correctness was checked

- **Automated:** 140 backend tests (fee-calculator unit tests plus integration tests against real PostgreSQL, with two API instances sharing one database for concurrency). Without `SFL_TEST_POSTGRES` the integration tests are skipped, never counted as passed.
- **Static:** `npm run build` (type-check) and `npm run lint` in `frontend/`. `npm test` runs vitest unit tests for the pure helpers.
- **Manual:** the frontend was run against the real API and PostgreSQL and the main workflows were exercised through the UI; the nginx example was checked in Docker. The exact steps were not recorded.

## Limits

- Tests written by the same assistant that wrote the code can share its misunderstandings; they show the code does what the tests say, not that the business rules were read correctly.
- Not verified: TLS, real hosting, production-scale performance (only a small single-machine load test was run, see the README), authentication (there is none).
- Treat any claim in the docs that is not backed by a test or command as unverified.
