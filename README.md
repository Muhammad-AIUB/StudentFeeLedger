# Student Fee & Due Ledger

A branch-based ledger for student admissions, fee collection, payment reversals and due tracking. A React frontend talks to an ASP.NET Core 8 API backed by PostgreSQL.

All amounts are whole Bangladeshi Taka (৳). All dates and times shown to users, and all report day boundaries, use `Asia/Dhaka`.

Further reading: [DECISIONS.md](DECISIONS.md) (engineering decisions and trade-offs) and [AI_USAGE.md](AI_USAGE.md) (AI-assisted development).

## Quick start

Needs Docker, the .NET 8 SDK and Node.js 20+. From the repository root:

```bash
docker compose up -d --wait        # PostgreSQL 16 on :5432 and Redis 7 on :6379

cd backend
export ConnectionStrings__Postgres="Host=localhost;Port=5432;Database=studentfeeledger;Username=studentfeeledger;Password=devpassword"
export ConnectionStrings__Redis="localhost:6379"
dotnet tool restore
dotnet ef database update --project src/StudentFeeLedger.Api
dotnet run --project src/StudentFeeLedger.Api                  # API on http://localhost:8080
```

In a second terminal:

```bash
cd frontend && npm install && npm run dev                      # app on http://localhost:5173
```

Run every backend test (all 140 run only when both variables are set; otherwise integration tests are reported as skipped):

```bash
cd backend
SFL_TEST_POSTGRES="Host=localhost;Port=5432;Database=postgres;Username=studentfeeledger;Password=devpassword" \
SFL_TEST_REDIS="localhost:6379" dotnet test
```

Frontend checks: `cd frontend && npm test && npm run lint && npm run build`. The password `devpassword` is a local-development value from [docker-compose.yml](docker-compose.yml) only.

## Contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Repository structure](#repository-structure)
4. [Prerequisites](#prerequisites)
5. [Environment configuration](#environment-configuration)
6. [PostgreSQL setup](#postgresql-setup)
7. [Redis](#redis)
8. [Database migrations](#database-migrations)
9. [Running the backend](#running-the-backend)
10. [Running the frontend](#running-the-frontend)
11. [API summary](#api-summary)
12. [Financial rules](#financial-rules)
13. [Testing](#testing)
14. [Load test](#load-test)
15. [Production deployment](#production-deployment)
16. [Known limitations](#known-limitations)

## Features

- **Setup:** create branches, programs (with their courses and fees), and update a course's current fee.
- **Admission:** register a student at a branch for a program, pick courses, apply a percentage discount. Fees and discount are frozen on the student at admission time.
- **Payments:** receive a payment against a student's due; each payment gets a branch-specific 10-digit receipt number.
- **Reversals:** reverse a payment with a mandatory reason. Payments are never edited or deleted.
- **Student ledger:** per-student fee breakdown, payments, reversals, total paid and due.
- **Daily collection report:** per-branch payments and reversals for one Dhaka calendar day.
- **Outstanding due report:** per-branch, grouped by program.
- **Branch selection:** the cashier picks a branch from the top bar (remembered in `localStorage`). There is no login or authentication.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, React Router, Recharts |
| Backend | ASP.NET Core 8 (controllers), Entity Framework Core 8, Npgsql, snake_case naming |
| Database | PostgreSQL 16 |
| Redis | StackExchange.Redis; caches the branch and program lists only (see [Redis](#redis)) |
| Backend tests | xUnit, `Microsoft.AspNetCore.Mvc.Testing`, real PostgreSQL |
| Frontend checks | `tsc -b` (type-check), `oxlint`, and `vitest` unit tests |

## Repository structure

```text
.
├── frontend/                 React app (run npm commands here)
│   ├── src/
│   │   ├── api/              API client, endpoint functions, response types
│   │   ├── features/         Feature modules (admission, branch, dashboard, setup, students)
│   │   ├── pages/            Route pages
│   │   └── components/       Layout and shared UI
│   ├── public/
│   ├── index.html
│   ├── vite.config.ts        Dev server + /api proxy
│   ├── package.json          Frontend scripts
│   └── .env.example          Frontend environment template
├── backend/
│   ├── StudentFeeLedger.sln
│   ├── .env.example          Backend environment template
│   ├── .config/dotnet-tools.json   Pins dotnet-ef 8.0.11
│   ├── src/StudentFeeLedger.Api/
│   │   ├── Controllers/      Branches, Programs, Students, Payments, Reports
│   │   ├── Services/         FeeCalculator, StudentLedgerLock, DhakaDay
│   │   ├── Domain/Entities/
│   │   └── Infrastructure/Data/   DbContext, entity configurations, Migrations/
│   └── tests/StudentFeeLedger.Api.Tests/   xUnit tests
├── docker-compose.yml        Local PostgreSQL + Redis
├── loadtest/                 Load test script (see Load test)
├── README.md  DECISIONS.md  AI_USAGE.md
```

## Prerequisites

- Node.js 20+ and npm
- .NET 8 SDK (or run the .NET commands inside the `mcr.microsoft.com/dotnet/sdk:8.0` Docker image)
- PostgreSQL 16 (Docker is the easiest way)

## Environment configuration

Never commit real values. `.env` and `.env.*` files are git-ignored; only the `.env.example` files are tracked.

**Backend** (see [backend/.env.example](backend/.env.example)). ASP.NET Core maps `__` to `:`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ConnectionStrings__Postgres` | Yes | Npgsql connection string. The API refuses to start without it. |
| `ConnectionStrings__Redis` | Yes | Redis connection string, e.g. `localhost:6379`. Must be non-empty or the API refuses to start. If the server is unreachable the API still works and reads PostgreSQL. See [Redis](#redis). |
| `Urls` | No | Listen address. Default in `appsettings.json`: `http://localhost:8080`. |
| `Cors__AllowedOrigins` | No | Comma-separated browser origins allowed to call the API directly. Default: `http://localhost:5173,http://127.0.0.1:5173`. `*` allows any origin. |

The backend does not load `.env` files itself; export the variables in your shell (or let your process manager provide them).

**Frontend** (see [frontend/.env.example](frontend/.env.example); copy to `frontend/.env.local`). Everything prefixed `VITE_` is bundled into the browser build, so put no secrets here.

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Backend URL the browser calls. `/api` (same origin, via the Vite proxy or a reverse proxy) or an absolute URL such as `http://localhost:8080`; for an absolute URL the page's origin must be listed in the backend's `Cors__AllowedOrigins`. |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8080` | Dev server only: where Vite forwards `/api`. |

## PostgreSQL setup

`docker compose up -d` (see [Quick start](#quick-start)) starts PostgreSQL and Redis with the password `devpassword`. To run PostgreSQL by hand instead:

```bash
docker run -d --name feeledger-pg -p 5432:5432 \
  -e POSTGRES_USER=studentfeeledger -e POSTGRES_PASSWORD=CHANGE_ME -e POSTGRES_DB=studentfeeledger \
  postgres:16
```

Replace `CHANGE_ME` with your own password and use the same value in the connection string.

## Redis

Redis caches **static reference data only**: the branch list (`GET /branches`) and the program/course list (`GET /programs`).

| Key | Holds | Invalidated by |
| --- | --- | --- |
| `sfl:ref:branches` | JSON of the branch list | `POST /branches` |
| `sfl:ref:programs` | JSON of the program list with courses and current fees | `POST /programs`, `PATCH /courses/{id}` |

- Entries expire after 60 seconds, so a missed invalidation heals itself.
- Due, paid, payments, receipts, students and reports are **never** cached; they always come from PostgreSQL. Admission reads course fees from PostgreSQL, not from the cache, so a stale cached list can never change a charged amount.
- Redis is optional at run time. If it is down, the API logs a warning, skips Redis for 10 seconds at a time and serves from PostgreSQL. It still needs `ConnectionStrings__Redis` set at startup.
- Run a local Redis with `docker run -d --name feeledger-redis -p 6379:6379 redis:7`.

See [DECISIONS.md](DECISIONS.md#12-redis-caches-reference-data-only) for the reasoning.

## Database migrations

The API does **not** migrate on startup. Apply migrations explicitly (EF Core migrations live in `backend/src/StudentFeeLedger.Api/Infrastructure/Data/Migrations`):

```bash
cd backend
export ConnectionStrings__Postgres="Host=localhost;Port=5432;Database=studentfeeledger;Username=studentfeeledger;Password=CHANGE_ME"
export ConnectionStrings__Redis="localhost:6379"
dotnet tool restore
dotnet ef database update --project src/StudentFeeLedger.Api
```

Existing migrations: `InitialCreate`, `AddBranchReceiptPrefix` (adds the per-branch receipt prefix and backfills existing branches) and `AddBranchNameUniqueIndex` (case-insensitive unique branch names).

## Running the backend

```bash
cd backend
# with the two environment variables from above exported
dotnet run --project src/StudentFeeLedger.Api      # http://localhost:8080
```

`GET http://localhost:8080/health` returns `200 {"status":"ok"}` once PostgreSQL is reachable (`503` otherwise). Redis is deliberately not part of this check because the API works without it.

## Running the frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api/* to the backend
npm run build      # type-check (tsc -b) and production build into dist/
npm run lint       # oxlint
```

Open the app, create a branch and a program with courses under **Setup**, then admit a student.

## API summary

The backend routes have **no** `/api` prefix. The frontend calls them under `/api`, and a proxy strips the prefix (see [Production deployment](#production-deployment)). Errors use problem-style JSON; validation failures return 400, missing resources 404, business-rule conflicts 409 or 422.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/branches` | List branches |
| POST | `/branches` | Create a branch (also allocates its receipt prefix and counter) |
| GET | `/programs` | List programs with courses |
| POST | `/programs` | Create a program with its courses |
| PATCH | `/courses/{courseId}` | Update a course's current fee (does not alter existing students) |
| GET | `/students?search=` | List students (case-insensitive match on name or mobile) with paid and due |
| POST | `/students` | Admit a student (computes and stores the fee snapshot) |
| GET | `/students/{studentId}` | Student detail: courses, payments, reversals, totals, due |
| POST | `/students/{studentId}/payments` | Receive a payment. Body: `branchId`, `amount`, optional `receivedAt` |
| POST | `/payments/{paymentId}/reversal` | Reverse a payment. Body: `reason` |
| GET | `/branches/{branchId}/collections?date=YYYY-MM-DD` | Daily collection report for a Dhaka day |
| GET | `/branches/{branchId}/due-report` | Outstanding due by program for students admitted at the branch |
| GET | `/health` | Readiness check (PostgreSQL reachable); an operational extra for load balancers and orchestrators |

Example (development, through the Vite proxy):

```bash
curl -X POST http://localhost:5173/api/students/1/payments \
  -H "Content-Type: application/json" \
  -d '{"branchId": 1, "amount": 5000}'
```

Response codes you will meet on payments: `201` created, `400` invalid input, `404` unknown student or branch, `409` receipt range exhausted or payment already reversed, `422` amount exceeds the current due.

## Financial rules

**Discount calculation and rounding.** The discount is a percentage between 0 and 100 with at most 2 decimal places. The total discount is `round-half-up(totalFee × percent / 100)`, computed in exact integer arithmetic (percent held in hundredths), so there is no floating-point error. The total is then split across courses by the largest remainder method: each course first gets `floor(fee × percent / 100)`, and the leftover Taka go one each to the courses with the largest fractional remainders (ties go to the lower course id). The per-course discounts always sum exactly to the total and never exceed a course's fee. Example from the tests: ৳1,000 at 12.35% gives a ৳124 discount.

**Fee snapshot.** At admission the server reads each course's *current* fee from the database (the client cannot send fees) and stores, per student and course, the course name, fee, discount and payable amount, plus the student's totals. Later changes to a course's fee do not affect admitted students.

**Due calculation.** `due = totalPayable − sum(amounts of payments that have no reversal)`. It is computed from stored rows on each request, not stored as a running balance.

**Overpayment prevention.** A payment must be a whole number of Taka greater than zero and not in the future. Inside a transaction the student row is locked (`SELECT ... FOR UPDATE`), the due is computed, and the payment is rejected with `422` if it exceeds the due. Concurrent payments for one student are therefore serialized, including across several API instances.

**Receipt numbers.** 10 digits: a 3-digit branch prefix (100 to 999, unique per branch, assigned at branch creation) followed by a 7-digit sequence (`1000000001` is the first receipt of the branch with prefix 100). The sequence comes from a per-branch counter row incremented in the same transaction as the payment insert, so a failed transaction rolls the counter back (no gaps) and concurrent payments queue on the row lock (no duplicates). A branch can issue 9,999,999 receipts; up to 900 branches can be created.

**Immutable payment and reversal records.** The API has no endpoint that updates or deletes a payment or a reversal. A mistake is corrected by recording a reversal (reason required, at most once per payment, enforced by a unique index). Immutability is enforced by the API surface, foreign keys with `RESTRICT`, and database triggers on `payments`, `payment_reversals` and `student_courses` that reject every `UPDATE` and `DELETE`. Privileges are not revoked, so a database owner or superuser could still disable the triggers and edit rows.

**Dhaka timezone reporting.** Timestamps are stored in UTC. A report for `date=2026-12-12` covers the half-open UTC range corresponding to `2026-12-12 00:00` up to (not including) `2026-12-13 00:00` in `Asia/Dhaka`, never the server's or browser's local zone. The report response includes the zone name and the UTC bounds. A payment belongs to the Dhaka day of its `receivedAt`; a reversal belongs to the Dhaka day of when it was recorded, and to the original payment's branch.

## Testing

```bash
# Frontend: unit tests for the pure calculation, validation and formatting helpers, plus static checks
cd frontend
npm test
npm run lint
npm run build

# Backend
cd ../backend
export SFL_TEST_POSTGRES="Host=localhost;Port=5432;Database=postgres;Username=studentfeeledger;Password=CHANGE_ME"
dotnet test
```

- `SFL_TEST_REDIS` (optional, e.g. `localhost:6379`) points the tests at a real Redis. With it, the 4 reference-data cache tests run; without it they are reported as skipped and every other test runs with Redis unreachable, which also exercises the fallback to PostgreSQL.
- `SFL_TEST_POSTGRES` must point at a PostgreSQL server where the user may `CREATE DATABASE` and `DROP DATABASE`. Each run creates a fresh database, applies the migrations, and drops it afterwards.
- **Without `SFL_TEST_POSTGRES` the integration tests are reported as skipped, not passed.** Only the pure unit tests (fee calculator) run.
- The integration tests start two API instances against one database to exercise concurrent payments, reversals and branch creation as in a multi-instance deployment.
- Each API instance caps its PostgreSQL pool at 20 connections unless the connection string sets `Maximum Pool Size` itself, so several instances fit inside PostgreSQL's default `max_connections` of 100 and extra requests wait instead of failing.
- These concurrency tests open many connections at once. PostgreSQL's default `max_connections` is 100. If another API instance or the load test is already holding connections on the same server, a few of them can fail with `500` ("too many clients already") and the tests will fail for that reason, not because of a code defect. Stop other API instances first (or raise `max_connections`) and run the suite again.
- Verified result (12 Dec 2026, Docker with the .NET 8 SDK image, PostgreSQL 16 and Redis 7): with `SFL_TEST_REDIS` set, **140 of 140 backend tests passed, 0 skipped**; without it, 136 passed and the 4 Redis tests were skipped. `npm run lint` and `npm run build` (inside `frontend/`) were clean.

## Load test

`loadtest/loadtest.mjs` is a dependency-free Node 18+ script that creates its own branches, programs and students and then hits a running, migrated API:

```bash
node loadtest/loadtest.mjs                      # default http://localhost:8080
node loadtest/loadtest.mjs http://host:8080     # or pass a base URL / set BASE_URL
```

It exits non-zero if any correctness check fails. Scenarios: (1) 600 payments across 40 students and 3 branches at 50 concurrent, checking 10-digit receipts, no duplicates and gapless per-branch sequences; (2) 60 concurrent payments of ৳100 against a student who owes ৳1,000, which must produce exactly 10 accepted and 50 rejected with `422`; (3) 30 concurrent reversals of one payment, exactly one may succeed; (4) 300 concurrent reads of the student list and daily collection.

Result of one run on 12 Dec 2026 (all checks passed). Setup: a laptop, the API started with `dotnet run` (Debug build, one instance) and PostgreSQL 16, both in Docker, load generator on the host:

| Scenario | Requests | Concurrency | Throughput | p50 | p95 | p99 | Outcome |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Payments, 3 branches | 600 | 50 | 928 req/s | 42 ms | 129 ms | 188 ms | 600 × `201`, receipts unique and gapless |
| 2. Overpayment race | 60 | 60 | 803 req/s | 53 ms | 71 ms | 73 ms | 10 × `201`, 50 × `422`, final due 0 |
| 3. Reversal race | 30 | 30 | 827 req/s | 29 ms | 35 ms | 35 ms | 1 × `201`, 29 × `409` |
| 4. Reads | 300 | 30 | 1302 req/s | 21 ms | 49 ms | 53 ms | 300 × `200` |

These are small, single-machine numbers from a debug build; they show the locking holds under concurrency, not production capacity. The test does not use several API instances (the integration tests do) or a realistic data size.

## Production deployment

### Architecture

```text
Browser ──► reverse proxy (nginx) ─┬─ /api/*  ──► ASP.NET Core API ──► PostgreSQL
                                   └─ /*      ──► static files from dist/ (SPA fallback to index.html)
```

The Vite proxy only exists in `npm run dev`. `npm run build` produces static files in `dist/`, and nothing in them proxies requests; `vite preview` is not a production server. The backend has no `/api` prefix, so the recommended production deployment uses a **reverse proxy** that serves `dist/`, forwards `/api/` to the API with the prefix stripped, and falls back to `index.html` for deep links such as `/students/1`. Served from a plain static host, every `/api/*` call returns 404 and screens show "Could not load branches".

### nginx example

Build with the default `VITE_API_BASE_URL=/api`. The trailing `/` in `proxy_pass` is what strips the `/api` prefix.

```nginx
server {
    listen 80;
    root /var/www/feeledger/dist;

    location /api/ {
        proxy_pass http://127.0.0.1:8080/;          # backend base URL, note the trailing slash
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### What was and was not verified

- **Verified:** this configuration with nginx 1.18 in Docker: static files, a deep link, and GET and POST through `/api/` to the real API and PostgreSQL.
- **Not verified:** TLS (the example listens on plain HTTP; add `listen 443 ssl;` and certificates before exposing it), caching headers, any real hosting provider, process supervision for the API, backups, monitoring, or production-scale load (only the small load test above was run).
- **Before real use:** the app has no authentication or authorization, so put it behind your own access control. Set production connection strings through your secret store, and run `dotnet ef database update` as an explicit deployment step.

## Known limitations

- No authentication, users or roles; branch selection is a client-side convenience, not a security boundary.
- Redis caches only the branch and program lists. Everything financial is read from PostgreSQL on every request.
- Payment and reversal immutability is enforced by the API and by database triggers, but not by revoked privileges; a database owner or superuser could disable the triggers.
- Frontend automated tests cover the pure helpers (discount preview, validation, Taka and Dhaka-time formatting). There are no component or end-to-end browser tests; the backend is the authority for every financial rule.
- TLS and real hosting have not been verified.
