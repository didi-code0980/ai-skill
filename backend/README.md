# Skill Matrix API

FastAPI backend for the **Skill Matrix** system — skill taxonomy, assessments, teams,
projects, learning, notifications, and AI-assisted resource matching. This document
covers the **bootstrap foundation** (project setup, DB connection, full schema, seed,
docs). Feature endpoints (auth, users, skills, …) are added in later plan steps.

---

## Tech stack

| Layer | Technology |
|---|---|
| Language / framework | Python 3.12 · FastAPI · Uvicorn |
| ORM | SQLAlchemy 2.0 (sync sessions) |
| Migrations | Alembic |
| Database | MySQL / **TiDB Cloud** (driver: PyMySQL + cryptography for SSL) |
| Validation / settings | Pydantic v2 · pydantic-settings |
| Auth | PyJWT (access + refresh) · passlib[bcrypt] |
| AI | Anthropic Python SDK (`claude-sonnet-4-20250514`) |
| Excel / PDF | openpyxl · pypdf · reportlab |
| Background jobs | FastAPI BackgroundTasks · APScheduler |
| File storage | Cloudflare R2 (S3-compatible) via boto3 |
| API docs | FastAPI OpenAPI — `/docs`, `/redoc`, `/openapi.json` |
| Dev / test | pytest · httpx · pytest-asyncio |

---

## Folder structure

```
backend/
├── pyproject.toml            # project metadata, deps, pytest config, `seed` script
├── requirements.txt          # pip dependency list
├── Dockerfile                # container image (run migrations before serving)
├── Makefile                  # make install/migrate/seed/dev/test shortcuts
├── alembic.ini               # Alembic config (URL injected at runtime by env.py)
├── .env.example              # every env var with safe placeholders
├── alembic/
│   ├── env.py                # wires Alembic to app.db.base metadata + settings.database_url
│   ├── script.py.mako        # migration template
│   └── versions/
│       └── 0001_initial_schema.py   # hand-written full schema (all 35 tables)
└── app/
    ├── main.py               # FastAPI app, CORS, exception handlers, OpenAPI + bearer scheme
    ├── core/
    │   ├── config.py         # pydantic-settings Settings from .env
    │   ├── security.py       # JWT encode/decode + bcrypt hash/verify
    │   ├── deps.py           # get_db, get_current_user, require_roles(...)
    │   ├── exceptions.py     # ApiException + global handlers
    │   └── enums.py          # status/role/type StrEnums (VARCHAR validation)
    ├── db/
    │   ├── base.py           # Base + imports every model (Alembic metadata)
    │   └── session.py        # engine, SessionLocal, get_db()
    ├── models/               # one SQLAlchemy 2.0 model file per entity (35 tables)
    │   └── base.py           # DeclarativeBase + Id/Timestamp/SoftDelete mixins
    ├── schemas/
    │   ├── common.py         # ApiResponse, PageResponse, CamelModel base
    │   ├── request/          # *Request models (added per feature)
    │   └── response/         # *Response models (added per feature)
    ├── api/
    │   └── health.py         # GET /api/health
    ├── services/             # business logic (added per feature)
    ├── utils/
    │   └── storage.py        # Cloudflare R2 helpers
    └── seed.py               # idempotent baseline seeding (+ --demo)
tests/                        # pytest + httpx TestClient (offline)
```

---

## Prerequisites

- **Python 3.12**
- A **TiDB Cloud** cluster (or local MySQL 8) — the app does NOT create the database itself.
- **Cloudflare R2** bucket — optional, only needed for avatar/document media features.

---

## Environment variables

Copy `.env.example` → `.env` and fill in the blanks. Never commit `.env`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DB_HOST` | ✅ | `gateway01…tidbcloud.com` | TiDB Cloud gateway hostname |
| `DB_PORT` | ✅ | `4000` | DB port (TiDB defaults to 4000) |
| `DB_NAME` | ✅ | `skill_matrix` | Database name (create it once, see below) |
| `DB_USER` | ✅ | — | DB username |
| `DB_PASSWORD` | ✅ | — | DB password |
| `SECRET_KEY` | ✅ | `change-me…` | JWT signing key (≥32 chars in prod) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | — | `15` | Access-token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | — | `7` | Refresh-token TTL |
| `CORS_ALLOWED_ORIGINS` | — | `["http://localhost:3000"]` | JSON array of allowed origins (frontend dev port) |
| `ANTHROPIC_API_KEY` | — | — | Claude API key (AI features) |
| `ANTHROPIC_MODEL` | — | `claude-sonnet-4-20250514` | Claude model id |
| `R2_ACCOUNT_ID` | — | — | Cloudflare R2 account id |
| `R2_ACCESS_KEY_ID` | — | — | R2 access key |
| `R2_SECRET_ACCESS_KEY` | — | — | R2 secret key |
| `R2_BUCKET` | — | `skill-matrix-media` | R2 bucket name |
| `R2_PUBLIC_BASE_URL` | — | — | Public/CDN base URL for object links |
| `SEED_ADMIN_EMAIL` | — | `admin@skillmatrix.local` | Seeded admin login |
| `SEED_ADMIN_PASSWORD` | — | `Admin@12345` | Seeded admin password (change after first login) |

> SMTP is **not** an env var — it lives in the `smtp_config` table, set via the admin panel.

---

## Setup & run

```bash
# 0) Create the database ONCE (the app/Alembic never CREATE DATABASE).
#    In the TiDB Cloud SQL console (or mysql client):
#    CREATE DATABASE IF NOT EXISTS skill_matrix CHARACTER SET utf8mb4;

cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                # then fill DB_* + SECRET_KEY

alembic upgrade head        # creates all 35 tables
python -m app.seed --demo   # seeds baseline (+ demo taxonomy)
uvicorn app.main:app --reload --port 8080   # serves API + docs at http://127.0.0.1:8080
```

`Makefile` shortcuts: `make install`, `make migrate`, `make seed` / `make seed-demo`,
`make dev`, `make test`.

---

## Database & migrations

**Alembic owns the schema.** The app NEVER calls `Base.metadata.create_all()` — all DDL
goes through migrations so the schema is deterministic and reviewable.

```bash
alembic upgrade head            # apply all migrations
alembic downgrade -1            # roll back the last migration
alembic revision -m "add foo"   # create a new (empty) migration to hand-edit
```

The initial migration `0001_initial_schema.py` is **hand-written** (not autogenerated)
so the 35-table schema is explicit. Design rules baked into it:

- BIGINT autoincrement `id` PK on every table; `created_at`/`updated_at` on every table;
  `deleted_at` on the 8 soft-delete tables.
- **No DB-level FOREIGN KEY constraints** — reference columns are plain BIGINT
  ("logical FK"), enforced in the service layer (TiDB- and evolution-friendly).
- **No SQL ENUM** — status/role/type are `VARCHAR`, validated by Pydantic enums in
  `app/core/enums.py`.
- **Only two hard UNIQUE keys:** `users.email` and `*_tokens.token_hash`.
- Non-unique secondary indexes on every logical-FK column, every status column, every
  `deleted_at`, plus composite `notifications(recipient_id, is_read)` and
  `audit_logs(entity_type, entity_id)`.
- InnoDB + utf8mb4; JSON columns use the native MySQL/TiDB JSON type.

---

## Seeding

```bash
python -m app.seed          # baseline only (prod-safe)
python -m app.seed --demo   # baseline + a small demo taxonomy
```

Idempotent (safe to re-run — every insert is guarded by a natural-key lookup). Seeds:

1. **rating_scale** — levels 1–5 (Beginner → Expert).
2. **Admin user** — from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, role `ADMIN`,
   `must_change_password=true` (forces a reset on first login). **Change the default
   password immediately.**
3. **email_templates** — one active template per trigger event (`ACCOUNT_CREATED`,
   `PASSWORD_RESET`, `DOCUMENT_ASSIGNED`, `LEARNING_REMINDER`, `GOAL_SUGGESTED`,
   `ASSESSMENT_REVIEWED`) with `{{variable}}` placeholders.
4. **notification_rules** — one per event; critical events
   (`ACCOUNT_CREATED`/`PASSWORD_RESET`/`DOCUMENT_ASSIGNED`) always fire, others get a
   3-day reminder cadence.
5. **permission_config** — default per-role toggles (e.g. `MANAGER.cross_team_read=false`).
6. **`--demo` only:** Career *Engineering* → Department *Frontend* → Skillsets *React*,
   *TypeScript* (each with 5 level descriptions) + Position *Frontend Developer*.

Seeding assumes migrations already ran; it never calls `create_all()`.

---

## API docs

| URL | What |
|---|---|
| `/docs` | Swagger UI (has an **Authorize** button — paste a JWT access token) |
| `/redoc` | ReDoc |
| `/openapi.json` | Raw OpenAPI schema |

Protected routes require `Authorization: Bearer <access_token>`. Routers are tagged by
feature group (auth, users, skills, teams, projects, documents, dashboard, config, ai,
notifications).

---

## Authentication & Profile (feature AUT-01..10)

| Method & path | Auth | Feature | Purpose |
|---|---|---|---|
| `POST /api/auth/login` | public | AUT-01 | email + password → access (15m) + refresh (7d) + user summary |
| `POST /api/auth/refresh` | public | AUT-03 | valid refresh token → new access token |
| `POST /api/auth/logout` | bearer | AUT-02 | revoke the supplied refresh token |
| `POST /api/auth/forgot-password` | public | AUT-04 | issue a 1-hour reset token + email it (always generic reply) |
| `POST /api/auth/reset-password` | public | AUT-04 | consume token, set new password, revoke sessions |
| `POST /api/auth/change-password` | bearer | AUT-05 | verify current, set new, clear `must_change_password` |
| `GET /api/users/me` | bearer | AUT-06 | current user's profile (canonical; also at deprecated alias `/api/profile/me`) |
| `PUT` / `PATCH /api/users/me` | bearer | AUT-06 | update own `fullName`/`phone`; read-only fields (email/role/position/team) → 422 |
| `PATCH /api/users/me/settings` | bearer | AUT-08 | update `emailNotifications` + `language` (`vi`/`en`; else 400) |
| `POST /api/users/me/avatar` | bearer | AUT-07 | upload avatar to R2 (jpg/png/webp ≤ 2 MB); purges the old object |
| `GET /api/users/me/assessments` | bearer | AUT-09 | paginated self assessment history (`PageResponse`) |
| `GET /api/users/me/team` | bearer | AUT-10 | my team (public view): teammate cards omit phone/email/manager scores |

Rules (all in `app/services/auth_service.py`): wrong password and unknown email return the
**same 401** (no enumeration); **5 consecutive failures → 15-min lock (423)**; non-`ACTIVE`
accounts are refused; access token = JWT (`sub`, `role`, `type`, `exp`); refresh/reset
tokens are **opaque random**, only their SHA-256 hash is stored; reset tokens are
**one-time** and revoke all sessions. Audit rows are written for login success/failure/lock,
password reset and change — never storing tokens or hashes. Password policy
(`app/utils/password.py`): 8–32 chars, ≥1 upper, ≥1 digit, ≥1 special.

Profile rules (all in `app/services/profile_service.py`): every route is **self-scoped**;
read-only fields rejected via `extra="forbid"` (422); avatar type/size guarded and the old
R2 object purged on replace (`users.avatar_url` stores the bare object **key**, resolved to
a public URL on the wire); settings language whitelisted to `vi`/`en`; manager-score
precedence via `utils/scoring.resolve_score` (`COALESCE(managerScore, selfScore)` +
`scoreSource`) — the team view exposes SELF scores only. Every profile write is audited;
soft-deleted users/teams are excluded from the team view. Canonical paths are
`/api/users/me*`; `/api/profile/me*` is a deprecated back-compat alias.

> **Set a strong `SECRET_KEY`** (≥32 bytes). The default is 30 bytes and JWT logs an
> `InsecureKeyLengthWarning`.

---

## User Management (feature USM-01..05) — ADMIN only

| Method & path | Feature | Purpose |
|---|---|---|
| `GET /api/users` | USM-01 | list + search/filter (`keyword`, `status`, `teamId`) + pagination (`page`, `size`); soft-deleted hidden unless `status=DELETED` |
| `POST /api/users` | USM-05 | create `{ email, role, fullName, positionId?, teamId? }`; generates a temp password, `mustChangePassword=true`, emails `ACCOUNT_CREATED`; duplicate email → 409 |
| `GET /api/users/{id}` | USM-01 | user detail (resolved position/team names) |
| `GET /api/users/{id}/activity` | USM-02 | activity timeline from `audit_logs`, paginated, with old/new diff (sensitive fields masked `******`) |
| `POST /api/users/{id}/lock` | USM-03 | set `status=LOCKED` + revoke refresh tokens (instant sign-out) |
| `POST /api/users/{id}/unlock` | USM-03 | set `status=ACTIVE` |
| `DELETE /api/users/{id}` | USM-04 | soft-delete (`status=DELETED`, `deleted_at`); releases team/project rosters; history kept |
| `PATCH /api/admin/users/{id}/status` | USM-03/04 | contract endpoint `{ action: LOCK\|UNLOCK\|DELETE }` (equivalent to the verb routes above) |

Rules (all in `app/services/user_service.py`): **ADMIN only** (`require_roles("ADMIN")`);
an admin **cannot lock or delete their own account** (403); **locking/deleting revokes all
refresh tokens** so the user is signed out on their next refresh; delete is **soft** and
sets `TeamMember.left_at` / `ProjectMember.out_date` to release rosters; the temp password
is **never returned** in the response (emailed only) — `ACCOUNT_CREATED` is a critical email
(always sent); every action is audited; activity diffs **mask** sensitive keys
(`password*`, `token*`, `secret`). Pagination defaults 20, max 100. Temp passwords come from
`utils/password.generate_temp_password` (policy-compliant).

---

## App Configuration & Access Control (feature CFG-01..04) — ADMIN only

Canonical paths follow API_CONTRACT.md §11 under `/api/admin/config/*`; the feature brief's
shorter paths (`/api/admin/positions`, `/rating-scale`, `/roles`, `/permissions`) are mounted
as aliases on the same handlers.

| Method & path | Feature | Purpose |
|---|---|---|
| `GET/POST /api/admin/config/positions` | CFG-03 | list / create positions (`title` + `requiredSkills:[{skillsetId,minLevel}]`) |
| `GET/PUT/PATCH/DELETE /api/admin/config/positions/{id}` | CFG-03 | detail / update / delete one position |
| `GET/PUT/PATCH /api/admin/config/rating-scale` | CFG-04 | the 5 level labels/descriptions; PUT/PATCH bulk-replace |
| `GET /api/admin/config/roles` | CFG-01 | the 3 fixed roles + permissions (read-only, informational) |
| `GET/PUT /api/admin/config/permissions` | CFG-02 | permission matrix `{feature,user,manager,admin}`; PUT bulk `{items:[{feature,role,enabled}]}` |

Rules (all in `app/services/config_service.py`): **ADMIN only**; `PositionResponse` =
`{id, code:"POS-001", title, requiredSkills, skillCount}` (skillset ids validated leniently —
taxonomy may not exist yet); **editing rating-scale labels never touches `skill_assessments`**
(display only — the service writes only `rating_scale` rows); roles are fixed
(`ADMIN/MANAGER/USER`); permission matrix enforces **(role, feature) uniqueness** in the
service (update-in-place, no duplicate rows) and **ADMIN is always-on** (never stored, always
`true`). Toggles take effect immediately: the scope layer reads them via
`app/core/permissions.has_permission(db, role, feature)`. Every config write is audited.

---

## Skill Taxonomy (feature SKL-01..04)

Hierarchy: **Career → Department → Skillset**. **Writes are ADMIN only; reads are open to any
authenticated user** (everyone needs the tree to self-assess).

| Method & path | Feature | Auth | Purpose |
|---|---|---|---|
| `GET/POST /api/skills/careers`, `PATCH/DELETE .../careers/{id}` | SKL-01 | read: any / write: ADMIN | career CRUD |
| `GET/POST /api/skills/departments`, `PATCH/DELETE .../departments/{id}` | SKL-02 | read: any / write: ADMIN | department CRUD (`careerId`); `?careerId=` filter |
| `GET/POST /api/skills/skillsets`, `PATCH/DELETE .../skillsets/{id}` | SKL-03 | read: any / write: ADMIN | skillset CRUD (`departmentId`, `levelDescriptions[5]`); `?departmentId=` filter |
| `GET /api/skills/tree` (alias `/taxonomy`) | SKL-03 | any | nested career→department→skillset tree |
| `GET /api/skills/template` | SKL-04 | ADMIN | download an `.xlsx` import template |
| `POST /api/skills/import` | SKL-04 | ADMIN | bulk-load skillsets from `.xlsx`; auto-creates missing careers/departments; per-row summary |
| `GET /api/skills/export` | SKL-04 | ADMIN | export the current taxonomy to `.xlsx` |

Rules (all in `app/services/skill_service.py`): **name unique within parent** (case-insensitive);
**skillsets require exactly 5 non-empty level descriptions** (stored as a `{"1".."5"}` JSON dict,
exposed as a 5-string array); **soft-delete** (`deleted_at`); **delete is blocked while children
exist** — career with departments or department with skillsets → **422** with a clear message;
`status` is **derived** from `deleted_at` (ACTIVE / DELETED — taxonomy has no status column).
Import upserts by `(career, department, skillset)` case-insensitively, **auto-creating missing
parents**, and is **idempotent** (re-importing the same file updates, never duplicates); the
summary reports `created/updated/skipped/errors[]` + `autoCreatedCareers/Departments`. xlsx
columns: `career_name, department_name, skillset_name, description, level_1..level_5`
(`app/utils/taxonomy_xlsx.py`, max 10,000 rows). Every write is audited.

---

## Team Management (feature TEM-01..04)

Scope: **ADMIN** = all teams + the only role that creates/deletes a team or sets/changes its
manager. **MANAGER** = read + rename/update only the team(s) they manage, manage their members,
write notes on their own team (cross-team read only if CFG-02 `cross_team_read` is on).
**USER** = no management access (403). Out-of-scope team for a manager -> **403** (no 404 leak).

| Method & path | Feature | Purpose |
|---|---|---|
| `GET /api/teams` | TEM-01 | list (ADMIN all / MANAGER own), paginated, with `memberCount` + manager summary |
| `GET /api/teams/{id}` | TEM-01 | team detail (scope-checked) |
| `POST /api/teams` | TEM-01 | **ADMIN only** create `{name, description?, managerId}` |
| `PATCH /api/teams/{id}` | TEM-01 | ADMIN any / MANAGER own rename+description; changing `managerId` is ADMIN-only |
| `DELETE /api/teams/{id}` | TEM-01 | **ADMIN only** soft-delete; detaches members (`left_at`); history kept |
| `GET /api/teams/{id}/members` | TEM-02 | `{active[], past[]}` + position + joinDate |
| `POST /api/teams/{id}/members` | TEM-02 | add `{userId, positionId?, joinDate?}`; **single-active-team MOVE** (returns `moved`) |
| `PATCH /api/teams/{id}/members/{userId}` | TEM-02 | reposition (`{positionId}`) |
| `DELETE /api/teams/{id}/members/{userId}` | TEM-02 | remove = soft leave (`left_at`); can't remove the manager |
| `GET /api/teams/{id}/members/{userId}` | TEM-03 | aggregate: profile + skills + goals + documents + notes |
| `GET/POST /api/teams/{id}/members/{userId}/notes` | TEM-03 | manager notes; **append-only**; subject can NEVER read (403) |
| `GET .../members/{userId}/activity` (alias `/change-log`) | TEM-04 | merged `audit_logs` + `assessment_logs`; `?action=` filter; paginated |

Rules (in `app/services/team_service.py`): **one active team per user** (add = atomic MOVE);
ADMIN-only create/delete + manager assignment; member_notes append-only + subject-blocked;
soft-delete/soft-leave only. `teamRole` (Manager/Member) is **derived** (managerId==userId),
never stored. Every write is audited.

---

## Assessments & Goals (feature SKL-05..10)

Manager-score precedence everywhere via the shared `utils/scoring.resolve_score`
(`COALESCE(managerScore, selfScore)` -> `score` + `scoreSource` = `MANAGER`/`SELF`/`null`).
Every score change appends an `assessment_logs` row (old->new). Scope via
`core/team_scope.py` (USER self; MANAGER own team + CFG-02 `cross_team_read`; ADMIN all).

| Method & path | Feature | Purpose |
|---|---|---|
| `GET /api/assessments/me` | SKL-05 | my assessments (one row/skillset) + effective `score`/`scoreSource` + `levelDescription` |
| `PUT /api/assessments/me/{skillsetId}` | SKL-05 | upsert `selfScore`+`selfNote`; logs history; `managerScore` never writable here |
| `GET /api/assessments/team/{teamId}/matrix` | SKL-06 | members x skillsets cells with `needsReview` flag (self changed after last review) |
| `PUT /api/assessments/{userId}/{skillsetId}/review` | SKL-06 | MANAGER own-team / ADMIN set `managerScore`+note+`assessedBy/At`; logs history |
| `GET /api/assessments/{userId}/{skillsetId}/history` | SKL-07 | timeline (SELF/MANAGER entries, newest first) |
| `GET /api/assessments/export` | SKL-08 | `.xlsx`, scope USER->own / MANAGER->team / ADMIN->all |
| `GET/POST /api/goals/me`, `PATCH /api/goals/me/{id}` | SKL-09 | my goals; create (target > current self-score else 422); edit only while IN_PROGRESS |
| `POST /api/goals/me/{id}/complete` | SKL-09 | mark COMPLETED + auto-upsert self-assessment at target (logged) |
| `POST /api/goals/suggest` | SKL-10 | MANAGER own-team / ADMIN propose; `GOAL_SUGGESTED` notify; **7-day anti-nag** re-suggest block |
| `POST /api/goals/me/{id}/accept` · `/reject` | SKL-10 | user accepts / rejects (reject -> CANCELLED, notifies manager, starts the 7-day cooldown) |

Rules (in `app/services/assessment_service.py` + `goal_service.py`): one current
`skill_assessment` per `(user, skillset)`; `current_level` auto-syncs from the self score;
goal `target` must exceed current self-score; completed/cancelled goals are read-only;
re-suggesting the same skillset to a user who recently rejected it is blocked for 7 days.
Every write is audited.

---

## Upskill Documents & Assignments (feature DOC-01..07)

Library reads open to any authenticated user; writes (create/edit/delete/assign/remind) are
ADMIN or MANAGER. PDFs go to R2 (`<=20MB`, `file_path` = object key); LINK/VIDEO store `url`.

| Method & path | Feature | Purpose |
|---|---|---|
| `GET /api/documents` | DOC-01 | library list (`keyword`,`type`,`skillsetId`,`showDeleted`(admin)); paginated |
| `GET /api/documents/{id}` | DOC-01 | document detail (PDF `url` resolved from R2 key) |
| `POST /api/documents` | DOC-01 | create — JSON for LINK/VIDEO, **multipart** for PDF (`<=20MB`); `skillsetTags >= 1` |
| `PATCH/DELETE /api/documents/{id}` | DOC-01 | edit / soft-delete; **manager edits only own docs**, ADMIN any |
| `POST /api/assignments` | DOC-02 | assign `{documentId, userId, deadline?}`; one OPEN per (user,doc) → **409**; notify + `DOCUMENT_ASSIGNED` email |
| `POST /api/assignments/team` | DOC-03 | fan-out to active members; **skips open assignments**; `{assignedCount, skippedCount}` |
| `GET /api/assignments/me` | DOC-04 | pending/completed; pending ordered overdue→due_soon→future→none; `deadlineState` + summary |
| `PATCH /api/assignments/{id}/status` | DOC-05 | **forward-only** NOT_STARTED→IN_PROGRESS→COMPLETED (backward 422); COMPLETED sets `completedAt`; owner-only |
| `GET /api/assignments/team/{teamId}/progress` | DOC-06 | MANAGER own / ADMIN: team avg % + per-member `{assigned,completed,overdue,progressPct}` |
| `POST /api/assignments/{id}/remind` | DOC-07 | `LEARNING_REMINDER` + `learning_reminders` row; **48h cooldown** per (user,doc) → 422 + `nextAllowedAt` |

Rules (in `app/services/document_service.py` + `assignment_service.py`): one OPEN assignment
per (user, document) — re-assign allowed only after completion; team fan-out is idempotent;
status transitions forward-only and completion never changes a skill score; deadlines are
visual (not gates) — completion after the deadline preserves `completedAt`; `DOCUMENT_ASSIGNED`
is a critical email (always sent), reminders respect the 48h cooldown. Every write is audited.

---

## Project Management (feature PRJ-01..06)

Projects move through a fixed lifecycle: **PLANNING → ACTIVE → CLOSED → ARCHIVED**.
Scope: **ADMIN** = all projects. **MANAGER** = projects they created (write) + projects
they are a member of (read). **USER** = projects they are a member of (read-only).
Out-of-scope project → **403** (never a 404 leak).

| Method & path | Feature | Auth | Purpose |
|---|---|---|---|
| `GET /api/projects` | PRJ-01 | any | Paginated list; scope-filtered; `?status=` (ARCHIVED hidden by default); `?search=` by name/customer; filters bookmarkable via query |
| `POST /api/projects` | PRJ-01 | MANAGER/ADMIN | Create `{name, customer?, description?, startDate?, endDate?}`; status **always locked to PLANNING** |
| `GET /api/projects/me` | PRJ-04 | any | Caller's own allocations split `{current[], past[]}`; no other member data |
| `GET /api/projects/{id}` | PRJ-01 | scope | Detail with `requirements[]` + current `allocations[]` |
| `PATCH /api/projects/{id}` | PRJ-01 | MANAGER(own)/ADMIN | Edit basics (name/customer/dates/description); status NOT changed here |
| `POST /api/projects/{id}/status` | PRJ-01 | MANAGER(own)/ADMIN | Lifecycle transition (validated in service); ARCHIVED→CLOSED is ADMIN-only |
| `DELETE /api/projects/{id}` | PRJ-01 | **ADMIN only** | Soft-delete (`deleted_at`); history preserved |
| `GET /api/projects/{id}/requirements` | PRJ-02 | scope | List skill requirements |
| `POST /api/projects/{id}/requirements` | PRJ-02 | MANAGER(own)/ADMIN | Add `{skillsetId, minLevel(1–5)}`; duplicate skillset → 422; CLOSED/ARCHIVED → 422 (ADMIN override) |
| `PATCH /api/projects/{id}/requirements/{reqId}` | PRJ-02 | MANAGER(own)/ADMIN | Edit `minLevel` |
| `DELETE /api/projects/{id}/requirements/{reqId}` | PRJ-02 | MANAGER(own)/ADMIN | Remove requirement |
| `GET /api/projects/{id}/members` | PRJ-03/05 | scope | `{current[], past[]}`; no email/phone exposed |
| `GET /api/projects/{id}/candidates` | PRJ-03 | MANAGER(own)/ADMIN | All active users not yet on project + rule-based `matchedCount/totalRequired` badge + `currentAllocations[]` (workload) |
| `POST /api/projects/{id}/members` | PRJ-03 | MANAGER(own)/ADMIN | Allocate `{userId, projectRole?, joinDate}`; blocked on CLOSED/ARCHIVED → 422 |
| `PATCH /api/projects/{id}/members/{userId}` | PRJ-03 | MANAGER(own)/ADMIN | Edit `projectRole` / `outDate` inline |
| `DELETE /api/projects/{id}/members/{userId}` | PRJ-03 | MANAGER(own)/ADMIN | Soft-remove: sets `outDate=today`; history preserved |
| `GET /api/projects/{id}/coverage` | PRJ-06 | scope | Deterministic skill-gap dashboard: per-requirement GREEN/AMBER/RED + upskill/bring-in suggestion lists |

**Status lifecycle transitions** (enforced in `project_service.py`):

| From | Allowed targets | Notes |
|---|---|---|
| PLANNING | ACTIVE | — |
| ACTIVE | CLOSED | — |
| CLOSED | ARCHIVED, ACTIVE | ACTIVE = reopen (warn) |
| ARCHIVED | CLOSED | **ADMIN only** (restore) |
| Any other | — | 422 `INVALID_STATUS_TRANSITION` |

**Coverage buckets** (PRJ-06): `met / total` of current members whose effective score ≥ minLevel.
GREEN = 100% · AMBER = 50–99% · RED < 50% (or no members). Uses `utils/scoring.resolve_score`
(manager-score precedence) — never calls an AI endpoint. Every write is audited.

---

## Conventions

- **Response envelope:** every endpoint returns `ApiResponse{success, message, data}`;
  list endpoints use `PageResponse{items, page, size, totalElements, totalPages}`.
- **Wire format:** camelCase on the wire (via `CamelModel`'s `to_camel` alias generator),
  snake_case in Python.
- **IDs:** integers (BIGINT in DB, `int` in Python / `number` in the FE).
- **Status enums:** users `ACTIVE/LOCKED/DELETED` (lock→LOCKED, unlock→ACTIVE);
  taxonomy `ACTIVE/INACTIVE/DELETED`; project `PLANNING/ACTIVE/CLOSED/ARCHIVED`; etc.
- **Low-constraint / logical-FK schema** — integrity is enforced in services, not the DB.
  Invariants the service layer (and tests) must guard:
  - one current `skill_assessment` row per `(user, skillset)`;
  - one active team per user (`team_members.left_at IS NULL`);
  - no duplicate `project_skill_requirement` per `(project, skillset)`;
  - `development_goals.target_level > current_level`;
  - taxonomy delete blocked while children exist;
  - one open `document_assignment` per `(user, document)`;
  - one `notification_rules` row per event.

---

## Testing

```bash
pytest          # or: make test
```

Tests run **offline** — the `get_db` dependency is overridden, so no DB is required:

- `test_health.py` — `/api/health` returns the wrapped ok response; health + bearer
  scheme appear in the OpenAPI schema.
- `test_schemas.py` — `ApiResponse`/`PageResponse` serialize camelCase.
- `test_models.py` — all 35 tables present, **no DB FKs**, VARCHAR status columns, only
  the two allowed UNIQUE keys, correct timestamp/soft-delete columns.

---

## Troubleshooting

- **TiDB SSL** — `DB_HOST` must be the gateway hostname from the TiDB console; the
  `database_url` adds `ssl_verify_cert=true&ssl_verify_identity=true`. TiDB presents a
  publicly-trusted cert, so no CA file is needed. `cryptography` must be installed.
- **`Unknown database 'skill_matrix'`** — create it once in the SQL console (see Setup);
  Alembic builds tables but not the database.
- **`Access denied` / auth errors** — re-check `DB_USER`/`DB_PASSWORD`; TiDB Cloud
  usernames are often prefixed (e.g. `<prefix>.root`).
- **bcrypt build errors** — ensure `passlib[bcrypt]` installed cleanly; on minimal images
  you may need build tools (the slim Docker image bundles wheels).
- **CORS errors from the SPA** — add the frontend origin to `CORS_ALLOWED_ORIGINS`
  (JSON array).
