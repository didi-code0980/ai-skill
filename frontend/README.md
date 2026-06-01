# Skill Matrix — Frontend (SPA)

React 18 + Vite 6 + TypeScript single-page app, managed with **pnpm**. Bootstrapped
from the Figma Make export (Tailwind v4, shadcn/Radix, lucide-react, Recharts,
react-hook-form, Motion, Sonner). Routing via React Router v7.

## Running

```bash
cd frontend
pnpm install
pnpm dev            # dev server on http://localhost:3000
pnpm build          # production build -> dist/
```

The dev server port is fixed to **3000** in [vite.config.ts](vite.config.ts).
Override per-run with `pnpm dev --port 4000`, or expose on your network with
`pnpm dev --host`.

## Mock vs. real backend

The app currently runs entirely on **mock data** — no backend required. Login uses the
demo role picker (USER / MANAGER / ADMIN).

Toggle is in [.env](.env):

| Var | Default | Meaning |
|---|---|---|
| `VITE_USE_MOCK` | `true` | global: `true` → services return mock data; `false` → call the real API |
| `VITE_USE_MOCK_<FEATURE>` | (unset) | per-feature override (e.g. `VITE_USE_MOCK_AUTH=false`); falls back to the global flag |
| `VITE_API_URL` | `/api` | API base; dev uses the Vite proxy below |

The dev proxy in [vite.config.ts](vite.config.ts) forwards `/api` →
`http://localhost:8080` (the FastAPI backend), so real wiring works without CORS.

### Auth is wired to the real backend ✅

Authentication is the first feature flipped off mock. With the backend running, set
`VITE_USE_MOCK_AUTH=false` to log in against the real API while **every other feature
stays on mock**:

1. Backend: `cd ../backend && .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8080`
2. Frontend: set `VITE_USE_MOCK_AUTH=false` in `.env`, then `pnpm dev`
3. Log in with a seeded user (e.g. `admin@admin.com`). In real mode the demo role picker
   is hidden; the email/password go to `POST /api/auth/login`.

The flow: login stores access+refresh tokens ([lib/api/client.ts](src/lib/api/client.ts)),
routes to `/change-password` when `requiresPasswordChange` is true (else `/dashboard`),
shows 401/423/503 errors inline; the sidebar identity loads from `GET /api/users/me`; the
fetch wrapper silently refreshes on a 401 and retries once; logout revokes the refresh
token.

Full auth screens (all wired to the API):

| Route | Screen | Endpoint |
|---|---|---|
| `/login` | sign in (demo picker hidden in real mode) | `POST /auth/login` |
| `/forgot-password` | request a reset link (always generic reply) | `POST /auth/forgot-password` |
| `/reset-password?token=…` | set a new password (live policy checklist) | `POST /auth/reset-password` |
| `/change-password` | forced first-login / manual change | `POST /auth/change-password` |

Errors and screens reuse the existing UI — no redesign.

## Architecture — swappable service layer

Every screen reads its data through a single service layer, so each feature can flip
mock → real independently without touching component rendering:

```
src/
├── lib/
│   ├── env.ts            # USE_MOCK + API_BASE_URL
│   └── api/
│       ├── client.ts     # fetch wrapper: Bearer token + 401→refresh→retry
│       └── types.ts      # ApiResponse<T>, PageResponse<T>
├── mocks/<feature>.ts    # the mock data (moved out of components)
├── services/<feature>.ts # seed<X>() (sync, mock) + async list/get<X>() (real)
└── app/components/*.tsx   # UI — imports data only via services/*
```

- `seed<X>()` returns mock data when `VITE_USE_MOCK=true` so first paint is identical to
  before the refactor.
- `list<X>()` / `get<X>()` are the real-API targets; when wiring a feature, switch the
  component to call the async function and set `VITE_USE_MOCK=false`.

The authoritative request/response shapes both this layer and the backend conform to live
in [../API_CONTRACT.md](../API_CONTRACT.md), which also contains the per-feature
**mock → real migration checklist**.

## Tests

```bash
pnpm test           # vitest — service-layer mock-contract smoke tests
```

## Notes

- Native `fetch` only (no axios), React Context + hooks (no Zustand), React Hook Form's
  built-in validation (no Zod) — per the project tech-stack decisions.
- shadcn/ui + Radix + Tailwind v4 is the component standard; MUI is present from the
  Figma export but being phased out.
