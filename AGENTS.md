# AGENTS.md — Skill Matrix

> This file is the single source of truth for AI coding agents working on this project.
> Read it first, then read the relevant `README.md` in `backend/` or `frontend/` before touching code.

---

## Project Overview

**Skill Matrix** is a web-based employee skill management and resource matching system. It supports skill taxonomy management, self and manager assessments, team/project staffing, learning document assignments, notifications, and AI-assisted features (JD analysis, gap analysis, smart resource matching, learning path generation).

The system is built as a **modular monolith**: a FastAPI backend and a React SPA frontend. Both are being built from scratch (greenfield). As of the latest state, the backend scaffold, database models, migrations, seeding, and authentication endpoints are complete. The frontend scaffold and auth wiring are complete. All other features currently run on mock data on the frontend and are not yet implemented on the backend.

- **Backend repo path:** `backend/`
- **Frontend repo path:** `frontend/`
- **API contract:** `API_CONTRACT.md` (single source of truth for request/response shapes)
- **High-level design:** `instruction/HLD.md`
- **System features:** `instruction/SYSTEM_FEATURE.md`
- **Implementation plan:** `instruction/plan.md`

---

## Technology Stack

### Backend

| Layer | Technology |
|---|---|
| Language / runtime | Python 3.12 |
| Web framework | FastAPI + Uvicorn (ASGI) |
| ORM | SQLAlchemy 2.0 (synchronous sessions) |
| Migrations | Alembic |
| Database | MySQL 8 / **TiDB Cloud** (PyMySQL + `cryptography` for SSL) |
| Validation / settings | Pydantic v2 + pydantic-settings |
| Auth | PyJWT (access tokens) + opaque refresh tokens (SHA-256 hashed) + passlib[bcrypt] |
| AI | Anthropic Python SDK (`claude-sonnet-4-20250514`) |
| File storage | Cloudflare R2 (S3-compatible) via boto3 |
| Excel / PDF | openpyxl, pypdf, reportlab |
| Background jobs | FastAPI `BackgroundTasks` + APScheduler |
| Testing | pytest + httpx + pytest-asyncio |

### Frontend

| Layer | Technology |
|---|---|
| Framework | React 18 (SPA) |
| Language | TypeScript |
| Build tool | Vite 6 |
| Package manager | pnpm (pinned to `pnpm@11.5.0`) |
| Router | React Router v7 |
| Styling | Tailwind CSS v4 |
| UI components | shadcn/ui (Radix UI primitives) — **standard** |
| Legacy UI | MUI v7 (from Figma Make export; **being phased out**) |
| Forms | react-hook-form (built-in validation; **no Zod**) |
| Charts | Recharts |
| Animation | Motion (Framer Motion successor), tw-animate-css |
| Icons | lucide-react (primary), @mui/icons-material (legacy) |
| Notifications | Sonner (toasts) |
| Testing | Vitest v4 |
| State management | React Context + hooks + localStorage (**no Zustand, no Redux**) |
| HTTP client | Native `fetch` only (**no Axios**) |

---

## Project Structure

### Root-level files & directories

```
.
├── backend/                 # FastAPI application
├── frontend/                # React SPA
├── instruction/             # Architecture docs & feature specs
│   ├── HLD.md               # High-level design, DB schema, C4 diagrams
│   ├── SYSTEM_FEATURE.md    # Feature map, design system, tech stack
│   ├── NOTE.md              # Hard project rules (short)
│   ├── plan.md              # Step-by-step implementation prompts
│   └── features/            # 9 per-feature technical contracts
├── API_CONTRACT.md          # API contract v1.1 — endpoint shapes, enums, migration checklist
├── .agent/                  # AI agent toolkit (skills, agents, workflows, rules)
├── .claude/                 # Claude Code settings & local permissions
└── AGENTS.md                # This file
```

### Backend structure

```
backend/
├── pyproject.toml           # Project metadata, dependencies, pytest config, `seed` entry point
├── requirements.txt         # pip-installable dependency list
├── Dockerfile               # python:3.12-slim, port 8080
├── Makefile                 # install, migrate, seed, dev, test shortcuts
├── .env / .env.example      # Environment variables (never commit .env)
├── alembic.ini              # Alembic config (URL injected at runtime)
├── alembic/
│   ├── env.py               # Wires Alembic to app.db.base metadata + settings.database_url
│   └── versions/
│       └── 0001_initial_schema.py   # Hand-written migration creating all 35 tables
├── app/
│   ├── main.py              # FastAPI app factory, CORS, exception handlers, router inclusion
│   ├── seed.py              # Idempotent baseline/demo data seeding script
│   ├── core/
│   │   ├── config.py        # pydantic-settings Settings class (.env loader)
│   │   ├── security.py      # JWT encode/decode, bcrypt hash, opaque token generation
│   │   ├── deps.py          # FastAPI dependencies: get_db, get_current_user, require_roles
│   │   ├── exceptions.py    # ApiException + global exception handlers
│   │   └── enums.py         # StrEnum classes for status/role/type validation
│   ├── db/
│   │   ├── base.py          # Re-exports Base + imports every model for Alembic metadata
│   │   └── session.py       # SQLAlchemy engine, SessionLocal, get_db()
│   ├── models/              # 35 SQLAlchemy 2.0 declarative models (one file per table)
│   │   └── base.py          # DeclarativeBase + IdMixin + TimestampMixin + SoftDeleteMixin
│   ├── schemas/
│   │   ├── common.py        # CamelModel, ApiResponse[T], PageResponse[T]
│   │   ├── request/         # Pydantic request models (added per feature)
│   │   └── response/        # Pydantic response models (added per feature)
│   ├── api/                 # FastAPI routers (added per feature)
│   ├── services/            # Business logic layer (added per feature)
│   └── utils/               # Password policy, scoring, R2 storage helpers
└── tests/                   # pytest suite (offline, no DB required for most tests)
```

### Frontend structure

```
frontend/
├── package.json             # Dependencies, scripts (dev, build, test)
├── vite.config.ts           # React plugin, Tailwind v4 Vite plugin, path alias `@/`, dev proxy
├── vitest.config.ts         # Vitest config: node env, includes src/**/*.test.ts
├── .env / .env.test         # Vite env vars (mock toggles, API URL)
├── index.html               # Vite HTML entry point
├── src/
│   ├── main.tsx             # Entry point: createRoot + render <App />
│   ├── app/
│   │   ├── App.tsx           # RouterProvider wrapper
│   │   ├── routes.tsx        # React Router v7 routes + auth/role loaders
│   │   ├── auth.ts           # localStorage auth helpers
│   │   ├── theme.ts          # Theme palette generator
│   │   └── components/       # Page components + ui/ primitives
│   │       ├── ui/           # 50+ shadcn/ui components (button, dialog, form, table, ...)
│   │       └── [pages].tsx   # Dashboard, Skills, Projects, Teams, etc.
│   ├── lib/
│   │   ├── env.ts            # USE_MOCK flags + API_BASE_URL
│   │   └── api/
│   │       ├── client.ts     # Native fetch wrapper: Bearer token, 401→refresh→retry
│   │       └── types.ts      # ApiResponse<T>, PageResponse<T>
│   ├── services/             # Swappable service layer (mock ↔ real)
│   │   ├── [feature].ts      # seed<X>() (sync, mock) + async list/get<X>() (real)
│   │   └── __tests__/        # Vitest tests (mock-contract, auth)
│   ├── mocks/                # Mock data files per feature
│   └── styles/               # index.css, tailwind.css, theme.css, fonts.css
```

---

## Build and Test Commands

### Backend

```bash
cd backend

# Setup
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Database (create DB once in TiDB/MySQL console, then run migrations)
alembic upgrade head              # apply all migrations
alembic downgrade -1              # roll back last migration
alembic revision -m "add foo"     # create new empty migration to hand-edit

# Seeding
python -m app.seed                # baseline only (prod-safe)
python -m app.seed --demo         # baseline + demo taxonomy

# Dev server
uvicorn app.main:app --reload --port 8080

# Tests (offline — no DB required for most tests)
pytest              # or: make test

# Makefile shortcuts
make install        # pip install -r requirements.txt
make migrate        # alembic upgrade head
make downgrade      # alembic downgrade -1
make seed           # python -m app.seed
make seed-demo      # python -m app.seed --demo
make dev            # uvicorn app.main:app --reload --port 8080
make test           # pytest -q
```

### Frontend

```bash
cd frontend

# Setup
pnpm install

# Dev server (port 3000, proxies /api → localhost:8080)
pnpm dev

# Production build
pnpm build          # outputs to dist/

# Tests
pnpm test           # vitest run
```

---

## Code Style Guidelines

### Backend (Python)

- **Layered architecture:** router → service → models. Never put business logic in routers.
- **Response envelope:** every endpoint returns `ApiResponse{success, message, data}`. List endpoints use `PageResponse{items, page, size, totalElements, totalPages}`.
- **Wire format:** camelCase on the wire (via `CamelModel`'s `to_camel` alias generator), snake_case in Python.
- **IDs:** integers (`BIGINT` autoincrement in DB, `int` in Python).
- **Error handling:** raise `ApiException` from `app/core/exceptions.py` for predictable errors; FastAPI global handlers convert them to JSON.
- **Enums:** use `StrEnum` classes in `app/core/enums.py` for validation; store as `VARCHAR` in the database (never SQL ENUM).
- **Database:**
  - **Alembic owns the schema.** The app NEVER calls `Base.metadata.create_all()`. All DDL goes through migrations.
  - **No DB-level FOREIGN KEY constraints.** Reference columns are plain `BIGINT` ("logical FK"), enforced in the service layer.
  - **Only two hard UNIQUE keys:** `users.email` and `*_tokens.token_hash`.
  - Soft delete via `deleted_at` on 8 tables; append-only history tables (`*_logs`).
  - InnoDB + utf8mb4; JSON columns use native MySQL/TiDB JSON type.
- **Auth:** JWT access tokens (15 min TTL) + opaque refresh tokens (7 day TTL, SHA-256 hash stored). Use `get_current_user` and `require_roles(...)` dependencies.
- **Scoring precedence:** `COALESCE(manager_score, self_score)` with `score_source` everywhere.
- **Password policy:** 8–32 chars, ≥1 uppercase, ≥1 digit, ≥1 special character.

### Frontend (TypeScript / React)

- **Component standard:** shadcn/ui + Radix UI + Tailwind v4. MUI is legacy and being phased out — do not add new MUI dependencies.
- **Forms:** react-hook-form with built-in validation. **No Zod.**
- **State:** React Context + hooks + localStorage. **No Zustand, no Redux, no Jotai.**
- **HTTP:** native `fetch` only. **No Axios.** The fetch wrapper in `lib/api/client.ts` handles Bearer tokens and 401→refresh→retry.
- **Service layer pattern:** every feature exposes `seed<X>()` (sync, returns mock data) and `list<X>()` / `get<X>()` (async, calls real API). Components import data only via `services/*`.
- **Mock toggling:** controlled by `VITE_USE_MOCK` (global) and `VITE_USE_MOCK_<FEATURE>` (per-feature override). Auth is the only feature currently wired to the real backend (`VITE_USE_MOCK_AUTH=false`).
- **Styling:** Tailwind CSS v4. Design direction is Retro-Futurism × Minimalism (NASA Mission Control / Bloomberg Terminal aesthetic). Strict 4-color palette: `#023246`, `#287094`, `#D4D4CE`, `#F6F6F6`.
- **Typography:** IBM Plex Sans/Mono, Space Grotesk.
- **No box-shadows, no gradients, no emoji.** 1px hairline borders, 2–4px radius.

---

## Testing Instructions

### Backend

Tests run **offline** for most files — `conftest.py` overrides `get_db` with a stub session.

| Test file | What it tests |
|---|---|
| `tests/test_health.py` | Health endpoint + OpenAPI schema assertions |
| `tests/test_schemas.py` | `ApiResponse` / `PageResponse` camelCase serialization |
| `tests/test_models.py` | Pure metadata: 35 tables, no FK constraints, correct indexes, soft-delete columns |
| `tests/test_auth.py` | Auth endpoints using an **in-memory SQLite DB** per fixture |
| `tests/test_profile.py` | Profile endpoints using in-memory SQLite |

Run with `pytest` or `make test`.

### Frontend

Tests are **Vitest** running in `node` environment (not jsdom), focused on the service layer:

| Test file | What it tests |
|---|---|
| `src/services/__tests__/mock-contract.test.ts` | Every `seed*()` returns correct demo data shape when `VITE_USE_MOCK=true` |
| `src/services/__tests__/auth.test.ts` | Auth service mock behavior |
| `src/services/__tests__/auth.real.test.ts` | Auth service real API behavior |

Run with `pnpm test`.

---

## Security Considerations

- **Never commit `.env` files.** Both backend and frontend have `.env` files with secrets.
- **JWT secret:** `SECRET_KEY` must be ≥32 bytes in production. The default is 30 bytes and triggers an `InsecureKeyLengthWarning`.
- **Password hashing:** bcrypt via passlib. `bcrypt==4.0.1` is pinned to avoid passlib 1.7.4 breakage.
- **Token storage:** refresh/reset tokens are opaque random strings; only their SHA-256 hash is stored in the database.
- **Lockout policy:** 5 consecutive failed login attempts → 15-minute lock (HTTP 423).
- **No enumeration:** wrong password and unknown email return the **same 401** response.
- **Self-scoping:** profile endpoints are strictly self-scoped; read-only fields rejected via `extra="forbid"` (422).
- **Audit logging:** every sensitive write (login success/failure/lock, password reset/change, profile updates) writes an `audit_log` row. Tokens and hashes are never stored in audit logs.
- **CORS:** configured via `CORS_ALLOWED_ORIGINS` (JSON array) in backend `.env`.
- **File uploads:** avatar uploads restricted to jpg/png/webp ≤ 2 MB; old R2 object purged on replacement.
- **SMTP credentials:** stored in the `smtp_config` database table (not env vars), set via admin panel.

---

## Development Conventions & Workflow Rules

These rules come from `instruction/NOTE.md` and are enforced by the `.claude/settings.json` hook:

1. **Always update documents** when requirements or tech stack change.
2. **After completing a feature, update READMEs** for frontend and backend.
3. **Always use skills in `.agent/`** when applicable.
4. **Always generate unit tests first before coding.**
5. **After changing any feature, run integration tests** on related components.

Additional conventions from `.agent/rules/GEMINI.md`:

- Read → Understand WHY → Apply PRINCIPLES → Code (never read → code).
- For complex requests, pass through the "Socratic Gate" (ask clarifying questions before implementing).
- Complex code / design tasks require a `{task-slug}.md` plan file.
- After editing, run validation: lint → type check → security check → tests.

---

## Deployment Process

### Backend (Docker)

The `backend/Dockerfile` builds a `python:3.12-slim` image:

```dockerfile
# Build image
docker build -t skill-matrix-api backend/

# Run migrations as a one-time job BEFORE serving traffic
docker run --rm skill-matrix-api alembic upgrade head

# Optionally seed
docker run --rm skill-matrix-api python -m app.seed

# Serve traffic
docker run -p 8080:8080 skill-matrix-api
```

The container exposes port `8080` and runs `uvicorn app.main:app --host 0.0.0.0 --port 8080`.

### Frontend

The frontend is a static SPA. `pnpm build` outputs to `frontend/dist/`. Serve `dist/` with any static file server (e.g., nginx, Cloudflare Pages, Vercel).

In production, the frontend expects the backend API at the same origin (`/api`) or the `VITE_API_URL` configured at build time.

---

## Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `DB_HOST` | ✅ | — | TiDB Cloud gateway or MySQL host |
| `DB_PORT` | ✅ | `4000` | Database port |
| `DB_NAME` | ✅ | `skill_matrix` | Database name (create it manually first) |
| `DB_USER` | ✅ | — | Database username |
| `DB_PASSWORD` | ✅ | — | Database password |
| `SECRET_KEY` | ✅ | `change-me…` | JWT signing key (≥32 chars in production) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | — | `15` | Access token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | — | `7` | Refresh token TTL |
| `CORS_ALLOWED_ORIGINS` | — | `["http://localhost:3000"]` | JSON array of allowed frontend origins |
| `ANTHROPIC_API_KEY` | — | — | Claude API key (AI features) |
| `ANTHROPIC_MODEL` | — | `claude-sonnet-4-20250514` | Claude model ID |
| `R2_ACCOUNT_ID` | — | — | Cloudflare R2 account ID |
| `R2_ACCESS_KEY_ID` | — | — | R2 access key |
| `R2_SECRET_ACCESS_KEY` | — | — | R2 secret key |
| `R2_BUCKET` | — | `skill-matrix-media` | R2 bucket name |
| `R2_PUBLIC_BASE_URL` | — | — | Public CDN base URL for media |
| `SEED_ADMIN_EMAIL` | — | `admin@skillmatrix.local` | Default admin login |
| `SEED_ADMIN_PASSWORD` | — | `Admin@12345` | Default admin password (change immediately) |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_USE_MOCK` | `true` | Global mock toggle |
| `VITE_USE_MOCK_<FEATURE>` | (unset) | Per-feature override (e.g., `VITE_USE_MOCK_AUTH`) |
| `VITE_API_URL` | `/api` | API base URL; dev uses Vite proxy to `localhost:8080` |

---

## Feature Implementation Status

| Feature Group | Backend | Frontend |
|---|---|---|
| Auth (AUT) | ✅ Real API done | ✅ Wired to real API |
| User Management (USM) | ❌ Not built | ❌ Mock only |
| Skillset Management (SKL) | ❌ Not built | ❌ Mock only |
| Documents (DOC) | ❌ Not built | ❌ Mock only |
| Team Management (TEM) | ❌ Not built | ❌ Mock only |
| Project Management (PRJ) | ❌ Not built | ❌ Mock only |
| Dashboard (DSH) | ❌ Not built | ❌ Mock only |
| Admin Config (CFG) | ❌ Not built | ❌ Mock only |
| AI Features (AI) | ❌ Not built | ❌ Mock only |

The authoritative mock → real migration checklist lives in `API_CONTRACT.md`.

---

## Key Files for Agents

Before starting work on any feature, read these files in order:

1. `AGENTS.md` (this file) — project overview and conventions.
2. `API_CONTRACT.md` — request/response shapes and enums for the feature you are building.
3. `instruction/plan.md` — implementation prompts and dependency chain for the feature.
4. `instruction/features/<FEATURE>.md` — detailed technical contract for the feature.
5. `backend/README.md` or `frontend/README.md` — local setup and conventions.
6. `.agent/ARCHITECTURE.md` — available specialist agents and skills.

For database work, always consult `instruction/HLD.md` for the ERD and column-level specs.
