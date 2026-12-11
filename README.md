# StudentFeeLedger

Student Fee & Due Ledger Management System — frontend.

React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn/ui · Lucide · React Router

```bash
npm install
npm run dev      # start dev server
npm run build    # type-check and build
```

## Local setup

Requirements: Node 20+, and either the .NET 8 SDK or Docker, plus PostgreSQL 16 (Docker is the easiest way).

### 1. Database

```bash
docker run -d --name feeledger-pg -p 5432:5432 \
  -e POSTGRES_USER=studentfeeledger -e POSTGRES_PASSWORD=CHANGE_ME -e POSTGRES_DB=studentfeeledger \
  postgres:16
```

### 2. Backend (ASP.NET Core 8, `http://localhost:8080`)

Settings come from environment variables (see `backend/.env.example`; never commit real values).
`ConnectionStrings__Redis` must be set to any value (the app only registers the connection, nothing uses it yet and the API starts without a Redis server).

```bash
cd backend
export ConnectionStrings__Postgres="Host=localhost;Port=5432;Database=studentfeeledger;Username=studentfeeledger;Password=CHANGE_ME"
export ConnectionStrings__Redis="localhost:6379"

dotnet tool restore
dotnet ef database update --project src/StudentFeeLedger.Api   # apply migrations (the API does not migrate on startup)
dotnet run --project src/StudentFeeLedger.Api                   # http://localhost:8080
```

No .NET SDK installed? Run the same commands inside `mcr.microsoft.com/dotnet/sdk:8.0` (mount `backend/` at `/src`, put the container on the same Docker network as Postgres and set `Urls=http://0.0.0.0:8080` plus a published port for `dotnet run`).

There is no health endpoint; `GET http://localhost:8080/branches` returning `200 []` is a quick readiness check.

### 3. Frontend (Vite, `http://localhost:5173`)

```bash
npm install
npm run dev
```

`npm run dev` proxies `/api/*` to the backend (see below). If the backend is not on `http://localhost:8080`, set `VITE_DEV_PROXY_TARGET` in `.env.local`.

### Tests

```bash
npm run lint && npm run build          # frontend

# backend: needs a PostgreSQL server where the user may CREATE/DROP DATABASE; without it the integration tests are SKIPPED
cd backend
SFL_TEST_POSTGRES="Host=localhost;Port=5432;Database=postgres;Username=studentfeeledger;Password=CHANGE_ME" dotnet test
```

## Connecting the frontend to the backend

The browser only ever calls `VITE_API_BASE_URL` (default `/api`). The backend routes have **no** `/api` prefix (`/branches`, `/students`, ...) and the backend has **no CORS policy**, so `/api` must be a same-origin path that something rewrites to the backend.

- **Development:** the Vite dev server (`npm run dev`) does this: `/api/x` is forwarded to `VITE_DEV_PROXY_TARGET/x`.
- **Production build:** `npm run build` emits static files in `dist/`. Nothing in `dist/` proxies requests, and `vite preview` is not a production server. Served from a plain static host, `/api/*` returns 404 and every screen shows "Could not load branches". A reverse proxy in front of both the static files and the API is required.
- There is no login: the cashier picks their branch from the top-bar menu. The choice is remembered in `localStorage` (per origin).

### Production: nginx reverse proxy

Build with the default `VITE_API_BASE_URL=/api`, serve `dist/` and forward `/api/` with the prefix stripped (the trailing `/` in `proxy_pass` does the stripping). `try_files` is needed so deep links such as `/students/1` load `index.html`.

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

Add TLS (e.g. `listen 443 ssl;` with your certificates) before exposing this to real users. This path (static files, deep link, GET and POST through `/api/` to the real API and PostgreSQL) was verified with nginx 1.18 in Docker; TLS, caching headers and your own hosting setup were not.

Pointing `VITE_API_BASE_URL` at a different origin is not supported as-is: it would need a CORS policy in the backend, which does not exist.
