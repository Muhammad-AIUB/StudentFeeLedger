# StudentFeeLedger

Student Fee & Due Ledger Management System — frontend.

React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn/ui · Lucide · React Router

```bash
npm install
npm run dev      # start dev server
npm run build    # type-check and build
```

## Connecting to the backend

The frontend talks to the ASP.NET Core API in `backend/` (default `http://localhost:8080`; see `backend/.env.example` for its database settings).

```bash
cp .env.example .env.local   # optional: the defaults already work for local development
npm run dev
```

- `VITE_API_BASE_URL` (default `/api`): where the browser sends requests. In development `/api` is proxied by Vite to `VITE_DEV_PROXY_TARGET` (default `http://localhost:8080`), because the backend has no CORS policy.
- For a production build, set `VITE_API_BASE_URL` to the backend's absolute URL (this needs CORS enabled on the backend) or serve both behind one reverse proxy under `/api`.
- There is no login: the cashier picks their branch from the top-bar menu. The choice is remembered in `localStorage`.
