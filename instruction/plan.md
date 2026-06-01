# Skill Matrix — AI Prompting Plan (Frontend + Backend)

> Use this file to prompt Claude Code feature by feature.
> Each section contains a ready-to-use Backend prompt and Frontend prompt.
> Copy the prompt block, paste into Claude Code, and work through them in order.
>
> **Priority constraint:** AI-01 Smart Resource Matching must be delivered as early as possible.
>
> **Reference:** Always tell Claude Code to read `SYSTEM.md` before starting any feature.
> Add this line at the top of every prompt:
> `Read SYSTEM.md in the .claude folder first, then do the following.`

---

## Target Tech Stack

| Layer | Technology |
|---|---|
| Backend | **Python 3.12 · FastAPI · Uvicorn** (REST API) |
| ORM | **SQLAlchemy 2.0** (sync sessions) |
| Migrations | **Alembic** |
| Database | **MySQL / TiDB Cloud** (driver: PyMySQL) |
| Validation / DTOs | **Pydantic v2** + `pydantic-settings` |
| Auth | **PyJWT** (access + refresh token) · **passlib[bcrypt]** password hash |
| AI | **Anthropic Python SDK** — model `claude-sonnet-4-20250514` |
| Email | **smtplib / email.message** (SMTP, configurable at runtime from DB) |
| Background work | **FastAPI BackgroundTasks** + **APScheduler** (cron jobs) |
| Excel | **openpyxl** |
| PDF read / write | **pypdf** (extract) · **reportlab** (generate) |
| File storage | **Cloudflare R2** (r2.cloudflarestorage, S3-compatible, via **boto3**) — static media: avatars, documents/PDFs |
| API docs | FastAPI built-in OpenAPI (`/docs`, `/redoc`, `/openapi.json`) |
| Frontend | **React 18.3 + Vite 6 + TypeScript** (SPA) · **pnpm** |
| Routing | **React Router v7** |
| Data fetching | **Native `fetch`** wrapper (no TanStack Query) |
| State | **React Context + hooks** (no Zustand) |
| Forms | **React Hook Form** — built-in validation (no Zod) |
| Charts | **Recharts** |
| UI components | **shadcn/ui (Radix UI primitives) + Tailwind CSS v4 + lucide-react**. MUI 7 / Emotion are present from the Figma Make export but are being phased out — shadcn/Radix is the standard. |
| Styling utils | class-variance-authority · clsx · tailwind-merge · tw-animate-css |
| Animation | **Motion** (Framer Motion) |
| Notifications | **Sonner** (toasts) |
| Other UI libs | cmdk (command menu) · vaul (drawer) · embla-carousel-react / react-slick (carousels) · react-day-picker + date-fns (dates) · input-otp · react-resizable-panels · react-responsive-masonry · react-dnd (drag & drop) · next-themes (theming) · @popperjs/react-popper · canvas-confetti |

---

## Dependency Chain

```
[DB Schema + Auth]
       ↓
[Skill Taxonomy: Career / Department / Skillset]
       ↓
[User Management + Team Management]
       ↓
[Skill Assessment]     [Project CRUD + Skill Requirements]
       ↓                          ↓
       └──────────┬───────────────┘
                  ↓
         ★ AI-01 RESOURCE MATCHING ★   ← unblocked at Sprint 3
                  ↓
     [Dashboard] [Documents] [Goals] [AI-02..06]
                  ↓
          [Phase 2: AI-07, AI-08]
```

---

## Current Codebase — What Already Exists

### Backend — Building from scratch with FastAPI + MySQL (TiDB Cloud)

> ❌ **No existing backend code.** Every BE step in this plan creates new files.
> Do NOT look for existing routers, services, or repositories — they do not exist.
> Follow the FastAPI Coding Conventions section for all patterns and structure.

| Module | Status |
|--------|--------|
| All backend endpoints | ❌ Build from scratch |
| Database | ❌ Empty TiDB Cloud MySQL instance — run Alembic migrations |
| Auth, Users, Skills, Teams | ❌ All new |
| Projects, Assessments, Documents, Goals | ❌ All new |
| Dashboard, AI, Notifications, Config | ❌ All new |

### Frontend — Building from scratch with React + Vite

> ❌ **No existing frontend code.** Every FE step in this plan creates new files.
> The whole SPA is greenfield: scaffold it in STEP 0.3 before any feature work.

| Feature | Status |
|---------|--------|
| Login / Logout | ❌ Build from scratch |
| Forgot / Reset / Change Password | ❌ Build from scratch |
| Profile (view/update, avatar, settings) | ❌ Build from scratch |
| Assessment History · Team Info | ❌ Build from scratch |
| User Management (admin) | ❌ Build from scratch |
| Skill Taxonomy CRUD | ❌ Build from scratch |
| Self-Assessment · Manager Review · Goals | ❌ Build from scratch |
| Document Library · My Upskill | ❌ Build from scratch |
| Team Management | ❌ Build from scratch |
| Project Management | ❌ Build from scratch |
| Personal Dashboard · Team Skill Matrix | ❌ Build from scratch |
| Exports (PDF / Excel / CSV) | ❌ Build from scratch |
| Admin Config (SMTP, templates, audit, permissions) | ❌ Build from scratch |
| AI-01..08 UIs | ❌ Build from scratch |
| Notification bell | ❌ Build from scratch |

### Critical FE foundations — must build in STEP 0.3 before any feature work

1. **Vite + React + TypeScript** app scaffold (no Next.js — pure SPA, managed with **pnpm**).
2. **React Router v7** with layout routes and route guards (no `middleware.ts`).
3. **React Context auth provider** (role-aware, persisted to `localStorage`) — no Zustand, no TanStack Query.
4. A small **`fetch` wrapper** with auth-header + 401-refresh handling (no axios, no BFF / Next API routes — the SPA calls FastAPI directly; dev uses a Vite proxy).
5. **React Hook Form** for every form (RHF's built-in validation — no Zod).
6. **shadcn/ui + Radix + Tailwind v4** component layer (MUI present from the export but not the standard).
7. **Role-aware navigation** and an **ADMIN-only** route group.

### Naming conventions

- **IDs:** `int` (Python/BE) / `number` (FE TS) — not UUID
- **User status:** `ACTIVE` / `DEACTIVE` / `DELETED` (map "lock" → `DEACTIVE`, "unlock" → `ACTIVE`)
- **Skill status:** `ACTIVE` / `INACTIVE` / `DELETED`
- **BE response wrapper:** `ApiResponse[T] { success, message, data }` (Pydantic generic)
- **BE page response:** `PageResponse[T] { items, page, size, totalElements, totalPages }`
- **Python naming:** modules/files `snake_case`, classes `PascalCase`, functions/vars `snake_case`
- **Python package naming:** lower-case (`app.api`, `app.services`, `app.models`)
- **Router prefix:** `/api/{resource}` e.g. `/api/auth`, `/api/users`, `/api/teams`
- **Schema naming:** `{Entity}Request` for input, `{Entity}Response` for output
- **JSON serialization:** Pydantic with a `to_camel` alias generator + `populate_by_name=True`, so the wire format stays `camelCase` (matches FE) while Python code stays `snake_case`

---

## PHASE 0 — Project Bootstrap

### STEP 0.1 — Backend: FastAPI Project Setup ❌ New project — build from scratch

```
Read SYSTEM.md in the .claude folder first, then do the following.

Create a new FastAPI Python backend project for the Skill Matrix system.
Tech stack: Python 3.12 · FastAPI · Uvicorn · SQLAlchemy 2.0 · Alembic ·
            PyMySQL · TiDB Cloud · Pydantic v2 · pydantic-settings · PyJWT ·
            passlib[bcrypt]

--- PROJECT STRUCTURE ---

Create the following structure under backend/:
  backend/
  ├── pyproject.toml
  ├── requirements.txt
  ├── Dockerfile
  ├── .env.example
  ├── alembic.ini
  ├── alembic/
  │   ├── env.py                          # wires Alembic to app.db.base metadata + settings
  │   └── versions/                       # migration scripts: 0001_initial.py, etc.
  └── app/
      ├── __init__.py
      ├── main.py                         # FastAPI() app, router includes, exception handlers, CORS
      ├── core/
      │   ├── config.py                   # pydantic-settings Settings (loaded from .env)
      │   ├── security.py                 # JWT encode/decode + password hash/verify
      │   ├── deps.py                      # get_db, get_current_user, require_roles(...)
      │   └── exceptions.py               # ApiException + global exception handlers
      ├── db/
      │   ├── base.py                     # DeclarativeBase + import all models for metadata
      │   └── session.py                  # engine, SessionLocal, get_db() dependency
      ├── models/                         # SQLAlchemy ORM models (one file per entity)
      ├── schemas/
      │   ├── common.py                   # ApiResponse, PageResponse, CamelModel base
      │   ├── request/                    # *Request Pydantic models
      │   └── response/                   # *Response Pydantic models
      ├── api/                            # APIRouter modules (one per feature group)
      │   └── health.py
      ├── services/                       # business logic
      ├── utils/                          # excel, pdf, file storage, pagination helpers
      └── seed.py                         # one-time data seeding (admin, rating scale, templates)
      tests/                              # pytest + httpx TestClient

--- DEPENDENCIES (requirements.txt / pyproject.toml) ---

  fastapi
  uvicorn[standard]
  sqlalchemy>=2.0
  alembic
  pymysql                       # MySQL driver (TiDB-compatible)
  cryptography                  # required by PyMySQL for TiDB SSL
  pydantic>=2
  pydantic-settings
  python-multipart              # file uploads (avatars, documents)
  pyjwt                         # JWT encode/decode
  passlib[bcrypt]               # bcrypt password hashing
  anthropic                     # Claude API client (AI features)
  openpyxl                      # Excel .xlsx import/export
  pypdf                         # PDF text extraction (AI-04)
  reportlab                     # PDF export (profile PDF)
  apscheduler                   # scheduled jobs (reminders, risk alerts)
  cachetools                    # in-memory TTL cache (AI-05 sessions)
  boto3                         # Cloudflare R2 (S3-compatible) client for static media
  email-validator               # EmailStr validation

Dev / test:
  pytest
  httpx                         # TestClient transport
  pytest-asyncio

--- APPLICATION CONFIG (app/core/config.py) ---

Use pydantic-settings. All values come from environment / .env:

  from pydantic_settings import BaseSettings, SettingsConfigDict

  class Settings(BaseSettings):
      model_config = SettingsConfigDict(env_file=".env", extra="ignore")

      # Database (TiDB Cloud / MySQL)
      db_host: str
      db_port: int = 4000
      db_name: str = "skill_matrix"
      db_user: str
      db_password: str

      # JWT
      secret_key: str
      access_token_expire_minutes: int = 15
      refresh_token_expire_days: int = 7

      # CORS
      cors_allowed_origins: list[str] = ["http://localhost:5173"]

      # Anthropic
      anthropic_api_key: str = ""
      anthropic_model: str = "claude-sonnet-4-20250514"

      # Storage — Cloudflare R2 (S3-compatible) for all static media
      r2_account_id: str = ""
      r2_access_key_id: str = ""
      r2_secret_access_key: str = ""
      r2_bucket: str = "skill-matrix-media"
      r2_public_base_url: str = ""          # public/CDN base URL used to build object URLs

      @property
      def r2_endpoint_url(self) -> str:
          return f"https://{self.r2_account_id}.r2.cloudflarestorage.com"

      @property
      def database_url(self) -> str:
          # TiDB Cloud requires SSL; PyMySQL enables it with ssl params.
          return (
              f"mysql+pymysql://{self.db_user}:{self.db_password}"
              f"@{self.db_host}:{self.db_port}/{self.db_name}"
              f"?charset=utf8mb4&ssl_verify_cert=true&ssl_verify_identity=true"
          )

  settings = Settings()

--- DATABASE SESSION (app/db/session.py) ---

  from sqlalchemy import create_engine
  from sqlalchemy.orm import sessionmaker
  from app.core.config import settings

  engine = create_engine(settings.database_url, pool_size=10, pool_pre_ping=True)
  SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

  def get_db():
      db = SessionLocal()
      try:
          yield db
      finally:
          db.close()

NOTE: Alembic owns the schema — NEVER call Base.metadata.create_all() at startup.

--- OBJECT STORAGE (app/utils/storage.py) ---

All static media (avatars, documents/PDFs) lives in Cloudflare R2 (S3-compatible).
Use boto3 pointed at the R2 endpoint. Store the object KEY in the DB; serve via the
public/CDN base URL (or a presigned GET for private objects). No local disk in prod.

  import boto3
  from app.core.config import settings

  _r2 = boto3.client(
      "s3",
      endpoint_url=settings.r2_endpoint_url,
      aws_access_key_id=settings.r2_access_key_id,
      aws_secret_access_key=settings.r2_secret_access_key,
      region_name="auto",
  )

  def put_object(key: str, data: bytes, content_type: str) -> str:
      _r2.put_object(Bucket=settings.r2_bucket, Key=key, Body=data, ContentType=content_type)
      return key

  def get_object_bytes(key: str) -> bytes:
      return _r2.get_object(Bucket=settings.r2_bucket, Key=key)["Body"].read()

  def delete_object(key: str) -> None:
      _r2.delete_object(Bucket=settings.r2_bucket, Key=key)

  def public_url(key: str) -> str:
      return f"{settings.r2_public_base_url.rstrip('/')}/{key}"

--- TIDB CLOUD CONNECTION NOTES ---

TiDB Cloud uses the MySQL wire protocol and requires SSL.
Set DB_HOST to the gateway hostname from the TiDB console
(e.g. gateway01.ap-southeast-1.prod.aws.tidbcloud.com).
PyMySQL presents the publicly-trusted TiDB Cloud certificate; the ssl_* params above
enable verification without shipping a separate CA file.

--- APP ENTRY POINT (app/main.py) ---

  from fastapi import FastAPI
  from fastapi.middleware.cors import CORSMiddleware
  from app.core.config import settings
  from app.core.exceptions import register_exception_handlers
  from app.api import health  # import each router module as it is built

  app = FastAPI(title="Skill Matrix API", version="1.0.0")

  app.add_middleware(
      CORSMiddleware,
      allow_origins=settings.cors_allowed_origins,
      allow_credentials=True,
      allow_methods=["*"],
      allow_headers=["*"],
  )

  register_exception_handlers(app)

  app.include_router(health.router, prefix="/api")
  # app.include_router(auth.router, prefix="/api/auth")  # added in later steps

FastAPI serves OpenAPI docs automatically at /docs and /redoc — no extra config.

--- STANDARD RESPONSE TYPES (app/schemas/common.py) ---

  from typing import Generic, TypeVar, Optional
  from pydantic import BaseModel, ConfigDict
  from pydantic.alias_generators import to_camel

  T = TypeVar("T")

  class CamelModel(BaseModel):
      # Base for every request/response: snake_case in Python, camelCase on the wire.
      model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True,
                                from_attributes=True)

  class ApiResponse(CamelModel, Generic[T]):
      success: bool = True
      message: str = "OK"
      data: Optional[T] = None

      @classmethod
      def ok(cls, data: T) -> "ApiResponse[T]":
          return cls(success=True, message="OK", data=data)

  class PageResponse(CamelModel, Generic[T]):
      items: list[T]
      page: int            # 1-based
      size: int
      total_elements: int
      total_pages: int

--- GLOBAL EXCEPTION HANDLING (app/core/exceptions.py) ---

  from fastapi import FastAPI, Request, status
  from fastapi.responses import JSONResponse
  from fastapi.exceptions import RequestValidationError

  class ApiException(Exception):
      def __init__(self, status_code: int, message: str, error_code: str = "ERROR"):
          self.status_code = status_code
          self.message = message
          self.error_code = error_code

  def register_exception_handlers(app: FastAPI) -> None:
      @app.exception_handler(ApiException)
      async def handle_api(request: Request, exc: ApiException):
          return JSONResponse(
              status_code=exc.status_code,
              content={"success": False, "message": exc.message, "errorCode": exc.error_code},
          )

      @app.exception_handler(RequestValidationError)
      async def handle_validation(request: Request, exc: RequestValidationError):
          msg = ", ".join(f"{e['loc'][-1]}: {e['msg']}" for e in exc.errors())
          return JSONResponse(status_code=422,
              content={"success": False, "message": msg, "errorCode": "VALIDATION_ERROR"})

      @app.exception_handler(Exception)
      async def handle_generic(request: Request, exc: Exception):
          return JSONResponse(status_code=500,
              content={"success": False, "message": "Internal server error",
                       "errorCode": "INTERNAL_ERROR"})

Authn failures raise ApiException(401, ...); authz failures raise ApiException(403, ...).

--- HEALTH CHECK (app/api/health.py) ---

  from fastapi import APIRouter, Depends
  from sqlalchemy import text
  from sqlalchemy.orm import Session
  from app.db.session import get_db

  router = APIRouter()

  @router.get("/health")
  def health(db: Session = Depends(get_db)):
      db.execute(text("SELECT 1"))
      return {"status": "ok", "db": "connected"}

--- .env.example ---

DB_HOST=gateway01.ap-southeast-1.prod.aws.tidbcloud.com
DB_PORT=4000
DB_USER=your_tidb_user
DB_PASSWORD=your_tidb_password
DB_NAME=skill_matrix
SECRET_KEY=your-secret-key-min-32-chars
ANTHROPIC_API_KEY=
# Cloudflare R2 (S3-compatible) — static media (avatars, documents/PDFs)
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=skill-matrix-media
R2_PUBLIC_BASE_URL=
# SMTP is stored in the DB (smtp_config), not here — configured via the admin panel.
```

---

### STEP 0.2 — Backend: All SQLAlchemy Models + Initial Alembic Migration

```
Read SYSTEM.md in the .claude folder first, then do the following.

Create all SQLAlchemy ORM model classes and the initial Alembic migration script.
Base all field definitions on Section 3 (Data Entities) of SYSTEM.md.

--- BASE TYPES (app/db/base.py + app/models/base.py) ---

  from datetime import datetime
  from sqlalchemy import func
  from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

  class Base(DeclarativeBase):
      pass

  class TimestampMixin:
      created_at: Mapped[datetime] = mapped_column(
          server_default=func.now())
      updated_at: Mapped[datetime] = mapped_column(
          server_default=func.now(), onupdate=func.now())

  class SoftDeleteMixin(TimestampMixin):
      deleted_at: Mapped[datetime | None] = mapped_column(default=None)

--- ENTITY GUIDELINES (MySQL / TiDB) ---

- Every model: explicit __tablename__ = "snake_case_table".
- Charset / engine are set in the Alembic migration (DEFAULT CHARSET=utf8mb4 ENGINE=InnoDB).
- IDs: id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
- FKs: mapped_column(ForeignKey("users.id")) + relationship(..., lazy="select").
- Enums in DB: store as String(20); validate at the service layer with a Python Enum.
  (Do NOT use MySQL ENUM in DDL; do NOT bind a SQLAlchemy Enum to a column whose
   value set may grow without a migration.)
- JSON columns: use sqlalchemy.dialects.mysql.JSON (or sqlalchemy.JSON) mapped to
  Mapped[dict] / Mapped[list]. TiDB supports the native JSON type.
- Boolean → MySQL TINYINT(1); SQLAlchemy Boolean handles this automatically.
- Soft delete: filter with .where(Model.deleted_at.is_(None)) in queries.
  (Do NOT add a global filter that hides deleted rows — admin "show deleted" needs them.)

--- CREATE MODEL CLASSES in app/models/ ---

1. models/user.py — User
   (id, email UNIQUE, password_hash, full_name, avatar_url, phone,
    role String(20), status String(20), must_change_password Bool default False,
    position_id FK->positions (nullable), team_id FK->teams (nullable),
    career_id FK->careers (nullable),
    notification_email Bool default True, language String(10) default 'vi',
    timestamps + deleted_at)

2. models/career.py — Career
   (id, name, career_type, description, status String(20), timestamps)

3. models/department.py — Department
   (id, name, description, career_id FK->careers, status, timestamps)

4. models/skill.py — Skill
   (id, name, description, department_id FK->departments (nullable),
    level_descriptions JSON  # {1: "...", ..., 5: "..."},
    status String(20), timestamps)

5. models/position.py — Position
   (id, name, required_skills JSON  # [{"skillId": 1, "minLevel": 3}],
    timestamps)

6. models/team.py — Team
   (id, name, description, department_id FK->departments (nullable),
    status String(20), timestamps + deleted_at)

7. models/team_member.py — TeamMember
   (id, team_id FK, user_id FK,
    position_id FK->positions (nullable), note Text,
    joined_at, left_at (nullable))

8. models/team_manager.py — TeamManager (join table)
   (id, team_id FK, user_id FK)

9. models/skill_assessment.py — SkillAssessment
   (id, user_id FK, skill_id FK,
    self_score Int, manager_score Int, self_note Text, manager_note Text,
    assessed_by FK->users, assessed_at,
    assessment_ai_log JSON,
    UNIQUE(user_id, skill_id))

10. models/assessment_log.py — AssessmentLog
    (id, assessment_id FK, changed_by FK->users,
     field_changed String(50), old_value String(255), new_value String(255), changed_at)

11. models/project.py — Project
    (id, name, description, customer String(255),
     start_date Date, end_date Date,
     status String(20) default 'PLANNING',
     created_by FK->users, timestamps + deleted_at)

12. models/project_skill_requirement.py — ProjectSkillRequirement
    (id, project_id FK, skill_id FK, min_level Int, is_required Bool,
     UNIQUE(project_id, skill_id))

13. models/project_member.py — ProjectMember
    (id, project_id FK, user_id FK, project_role String(255),
     join_date Date, out_date Date, ai_matched Bool default False)

14. models/document.py — Document
    (id, title String(500), description Text,
     type String(10), url String(2000), file_path String(1000),
     skillset_tags JSON  # [skill ids],
     ai_tag_suggestions JSON,
     created_by FK->users, timestamps + deleted_at)

15. models/document_assignment.py — DocumentAssignment
    (id, document_id FK,
     assigned_to_user_id FK->users (nullable),
     assigned_to_team_id FK->teams (nullable),
     deadline Date, status String(20) default 'NOT_STARTED',
     assigned_by FK->users, assigned_at, completed_at)

16. models/development_goal.py — DevelopmentGoal
    (id, user_id FK, skill_id FK, target_level Int, current_level Int, note Text,
     suggested_by FK->users (nullable),
     status String(20) default 'IN_PROGRESS', completed_at)

17. models/notification.py — Notification
    (id, recipient_id FK->users, type String(100),
     title String(255), body Text,
     related_entity_type String(100), related_entity_id Int,
     is_read Bool default False, created_at)

18. models/audit_log.py — AuditLog
    (id, actor_id FK->users (nullable),
     action String(100), entity_type String(100), entity_id Int,
     old_data JSON, new_data JSON,
     ip_address String(50), user_agent Text, created_at)

19. models/email_template.py — EmailTemplate
    (id, name String(100), subject String(500), body_html Text,
     trigger_event String(100) UNIQUE, is_active Bool default True)

20. Config tables (models/smtp_config.py, rating_scale.py, notification_rule.py,
    password_reset_token.py, refresh_token.py, saved_query.py)

--- ALEMBIC INITIAL MIGRATION ---

Configure alembic/env.py to import Base.metadata from app.db.base and read the URL
from app.core.config.settings.database_url.

Create the first migration with raw MySQL DDL (autogenerate, then review):

  alembic revision -m "initial schema"

Hand-write / verify the DDL so each table uses InnoDB + utf8mb4, e.g.:

  CREATE TABLE users (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      full_name VARCHAR(255),
      avatar_url VARCHAR(1000),
      phone VARCHAR(50),
      role VARCHAR(20) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
      must_change_password TINYINT(1) NOT NULL DEFAULT 0,
      notification_email TINYINT(1) NOT NULL DEFAULT 1,
      language VARCHAR(10) NOT NULL DEFAULT 'vi',
      position_id BIGINT NULL,
      team_id BIGINT NULL,
      career_id BIGINT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at DATETIME NULL,
      INDEX idx_users_status (status),
      INDEX idx_users_team (team_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

  -- repeat the same pattern for every entity above
  -- foreign keys: add as op.create_foreign_key(...) after tables exist
  -- composite UNIQUE constraints: define inline / via op.create_unique_constraint
  -- JSON columns: use the native MySQL JSON type

Apply with: alembic upgrade head  (run manually or via container entrypoint).

--- SEED DATA (app/seed.py) ---

A seed function run once on first boot (call from a CLI command or an app startup
guard that checks counts first):

  def seed(db: Session) -> None:
      if db.query(User).count() == 0:
          db.add(User(
              email="admin@skillmatrix.local",
              password_hash=hash_password("Admin@1234"),
              full_name="System Administrator",
              role="ADMIN", status="ACTIVE", must_change_password=True,
          ))
      if db.query(RatingScale).count() == 0:
          db.add_all([
              RatingScale(level=1, label="Beginner", description="..."),
              RatingScale(level=2, label="Basic", description="..."),
              RatingScale(level=3, label="Intermediate", description="..."),
              RatingScale(level=4, label="Advanced", description="..."),
              RatingScale(level=5, label="Expert", description="..."),
          ])
      # Seed EmailTemplate rows — one per trigger event with placeholder body_html.
      db.commit()

Expose this as `python -m app.seed` (or a FastAPI startup hook guarded by count checks)
so it runs after the database is migrated and reachable.
```

### STEP 0.3 — Frontend: Foundation Setup ❌ New project — build from scratch

> The frontend is greenfield. Scaffold the Vite React SPA first.
> This step MUST be completed before any feature work — every other FE step depends on it.

```
Feature groups: ALL
Tasks covered: Foundation for all feature groups — must be done first

Read SYSTEM.md in the .claude folder first, then do the following.

The frontend is bootstrapped from the **Figma Make UI export** (`@figma/my-make-file`):
a Vite 6 + React 18.3 + TypeScript SPA, managed with **pnpm**. The export already
ships the full UI layer — Tailwind v4, shadcn/ui (Radix primitives), lucide-react,
Recharts, react-hook-form, Motion, Sonner, cmdk, vaul, react-day-picker, etc.
Build the app data/routing foundations ON TOP of that export.

  pnpm install          # restore the export's dependencies

Then add and wire the foundations:

1. Packages — the UI libs are already in package.json. Add only what the app layer needs:
   - react-router-dom (v7)   # routing (export ships react-router 7)
   Do NOT add TanStack Query, Zustand, Zod, or axios — the stack deliberately uses
   native fetch, React Context, and React Hook Form's built-in validation.

2. Project structure (src/):
   src/
   ├── main.tsx                  # mounts <App/> inside providers
   ├── App.tsx                   # <RouterProvider router={router}/>
   ├── router.tsx                # createBrowserRouter with layout + guarded routes
   ├── providers.tsx             # AuthProvider + ThemeProvider (next-themes) + Toaster (sonner)
   ├── lib/
   │   ├── api/
   │   │   ├── client.ts         # fetch wrapper (auth header, 401 refresh)
   │   │   └── endpoints.ts      # all endpoint functions, grouped by feature
   │   └── utils.ts              # cn() helper (clsx + tailwind-merge)
   ├── context/
   │   └── auth.context.tsx      # React Context auth provider (persisted)
   ├── components/
   │   ├── ui/                   # shadcn primitives (Card, Badge, Button, ...) from the export
   │   ├── guards/RoleGuard.tsx
   │   └── layout/{AppLayout,Sidebar,TopHeader}.tsx
   ├── features/                 # one folder per feature group, added in later steps
   └── types/                    # shared TS types

3. Vite config — dev proxy so the SPA can call the API without CORS pain:
   // vite.config.ts
   server: { proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } } }
   API base URL from import.meta.env.VITE_API_URL (default "/api").

4. fetch client (lib/api/client.ts):
   - baseUrl = import.meta.env.VITE_API_URL ?? "/api"
   - A thin wrapper around native fetch (apiGet/apiPost/...) that:
     · attaches `Authorization: Bearer <accessToken>` read from the auth context/localStorage,
     · on 401, calls POST /api/auth/refresh with the refresh token, updates stored tokens,
       and retries the original request once; if refresh fails → logout + redirect to /login.
   (This replaces Next.js middleware.ts entirely. No axios — use fetch.)

5. React Context auth provider (context/auth.context.tsx):
   State: { user: User | null, accessToken: string | null, refreshToken: string | null,
            isAuthenticated: boolean, mustChangePassword: boolean }
   Actions: login(loginResponse), logout(), updateUser(partial: Partial<User>)
   On login: decode the JWT to extract `role`, store it on user.role.
   Persist tokens + user to localStorage manually (read on init, write on change).
   Expose via a useAuth() hook. (No Zustand.)

6. Routing + guards (router.tsx):
   Use React Router v7 layout routes (no Next.js route groups):
     /login, /forgot-password, /reset-password               → AuthLayout (public)
     /change-password, /dashboard, /profile, /projects, ...   → AppLayout (protected)
     /admin/*                                                 → AdminLayout (ADMIN only)
   Build a <ProtectedRoute> wrapper that reads useAuth() and redirects to /login
   when not authenticated, and a <RoleGuard allowedRoles={[...]}> for finer control.
   Add a /403 page; guards redirect there on role mismatch.

7. RoleGuard component (components/guards/RoleGuard.tsx):
   Props: { allowedRoles: Role[], children: ReactNode, fallback?: ReactNode }
   Reads role from useAuth(); renders children if allowed, else fallback (or null).

8. endpoints.ts — define all endpoint groups now (functions return typed promises):
   auth, users, teams, team-members, skills, departments, careers,
   assessments, projects, documents, goals, my-upskill, notifications,
   ai (resource-match, gap-analysis, learning-path, extract-skills,
       assessment-assistant, generate-taxonomy, trend, risk-score, matrix-query),
   admin (config/smtp, config/rating-scale, email-templates, notification-rules,
          positions, audit-logs),
   export (profile/pdf, team-matrix),
   dashboard (personal, team-matrix, completion-rate)

9. Role-aware navigation (components/layout/Sidebar.tsx):
   Each nav item has a `requiredRoles` field. The Sidebar filters items by the current
   user's role from useAuth().
   Admin group (Taxonomy, Users, Config) visible only to ADMIN.
   Team Skill Matrix visible to ADMIN + MANAGER, hidden from USER.

10. TypeScript types (src/types/):
    Define entities to match SYSTEM.md Section 3:
    - id: number
    - User status: 'ACTIVE' | 'DEACTIVE' | 'DELETED'
    - Skill status: 'ACTIVE' | 'INACTIVE' | 'DELETED'
    - Skill Assessment, Project, Document, Goal, Notification, etc.

11. Tailwind theme — encode the design tokens from SYSTEM.md (the four-color palette,
    IBM Plex Sans/Mono, 2–4px radius, 1px hairline borders) into tailwind.config + CSS vars.
```

---

## PHASE 1 — Authentication & User Foundation (Sprint 1)

### STEP 1.1 — Backend: Authentication Module ❌ Build from scratch

```
Feature groups: AUT-01
Tasks covered: Login/logout · Forgot password · Change password · Force password change on first login

Read SYSTEM.md in the .claude folder first, then do the following.

Build the complete Authentication module. All files are new — nothing exists yet.

Files to create:
  app/api/auth.py                       # APIRouter, prefix /api/auth
  app/services/auth_service.py
  app/services/audit_service.py         # audit logging helper (stub OK for now)
  app/core/security.py                  # JWT + password hashing (extend STEP 0.1)
  app/core/deps.py                      # get_current_user, require_roles (extend STEP 0.1)
  app/utils/password.py                 # password policy validator
  app/schemas/request/auth.py           # Login/Forgot/Reset/ChangePassword requests
  app/schemas/response/auth.py          # LoginResponse
  app/repositories/user_repo.py         # optional thin query helpers (or query in service)

--- SCHEMAS (app/schemas/request/auth.py, response/auth.py) ---

  from pydantic import EmailStr, Field
  from app.schemas.common import CamelModel

  class LoginRequest(CamelModel):
      email: EmailStr
      password: str = Field(min_length=1)

  class LoginResponse(CamelModel):
      access_token: str
      refresh_token: str
      token_type: str = "bearer"
      requires_password_change: bool

  class ForgotPasswordRequest(CamelModel):
      email: EmailStr

  class ResetPasswordRequest(CamelModel):
      token: str
      new_password: str

  class ChangePasswordRequest(CamelModel):
      current_password: str
      new_password: str

--- SECURITY (app/core/security.py) ---

  from datetime import datetime, timedelta, timezone
  import jwt
  from passlib.context import CryptContext
  from app.core.config import settings

  pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

  def hash_password(raw: str) -> str:
      return pwd_context.hash(raw)

  def verify_password(raw: str, hashed: str) -> bool:
      return pwd_context.verify(raw, hashed)

  def create_access_token(user) -> str:
      now = datetime.now(timezone.utc)
      payload = {
          "sub": str(user.id),
          "email": user.email,
          "role": user.role,
          "iat": now,
          "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
      }
      return jwt.encode(payload, settings.secret_key, algorithm="HS256")

  def create_refresh_token(user_id: int) -> str:
      # longer expiry; persist the token hash in refresh_tokens
      ...

  def decode_token(token: str) -> dict:
      return jwt.decode(token, settings.secret_key, algorithms=["HS256"])

--- AUTH DEPENDENCY (app/core/deps.py) ---

  from fastapi import Depends, Request
  from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
  from sqlalchemy.orm import Session
  from app.db.session import get_db
  from app.core.security import decode_token
  from app.core.exceptions import ApiException

  bearer = HTTPBearer(auto_error=False)

  def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer),
                       db: Session = Depends(get_db)):
      if creds is None:
          raise ApiException(401, "Not authenticated", "UNAUTHENTICATED")
      try:
          claims = decode_token(creds.credentials)
      except jwt.PyJWTError:
          raise ApiException(401, "Invalid token", "UNAUTHENTICATED")
      user = db.get(User, int(claims["sub"]))
      if user is None or user.status != "ACTIVE":
          raise ApiException(401, "Invalid token", "UNAUTHENTICATED")
      return user

  def require_roles(*roles: str):
      def checker(current=Depends(get_current_user)):
          if current.role not in roles:
              raise ApiException(403, "Insufficient permissions", "FORBIDDEN")
          return current
      return checker

  # Usage: current = Depends(require_roles("ADMIN"))

--- PASSWORD POLICY (app/utils/password.py) ---

Enforce the full SYSTEM.md policy: 8–32 chars, ≥1 uppercase, ≥1 digit, ≥1 special char.

  import re
  from app.core.exceptions import ApiException

  def validate_password(pw: str) -> None:
      errors = []
      if not (8 <= len(pw) <= 32): errors.append("8–32 characters")
      if not re.search(r"[A-Z]", pw): errors.append("1 uppercase letter")
      if not re.search(r"\d", pw): errors.append("1 digit")
      if not re.search(r"[^A-Za-z0-9]", pw): errors.append("1 special character")
      if errors:
          raise ApiException(400, "Password must have: " + ", ".join(errors), "WEAK_PASSWORD")

--- AUDIT STUB (app/services/audit_service.py) ---

  class AuditService:
      def __init__(self, db: Session):
          self.db = db

      def log(self, *, actor_id, action, entity_type, entity_id=None,
              old_data=None, new_data=None, ip_address=None, user_agent=None):
          self.db.add(AuditLog(actor_id=actor_id, action=action, entity_type=entity_type,
                               entity_id=entity_id, old_data=old_data, new_data=new_data,
                               ip_address=ip_address, user_agent=user_agent))
          # caller commits; for heavy paths, offload via BackgroundTasks.

--- ENDPOINTS (app/api/auth.py) ---

  router = APIRouter()

  @router.post("/login")
  def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
      return ApiResponse.ok(AuthService(db).login(body, request))

  @router.post("/refresh")
  def refresh(body: dict, db: Session = Depends(get_db)):
      return ApiResponse.ok(AuthService(db).refresh(body["refreshToken"]))

  @router.post("/logout")
  def logout(current=Depends(get_current_user), db: Session = Depends(get_db)):
      AuthService(db).logout(current); return ApiResponse.ok(None)

  @router.post("/forgot-password")
  def forgot(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
      AuthService(db).request_password_reset(body.email); return ApiResponse.ok(None)

  @router.post("/reset-password")
  def reset(body: ResetPasswordRequest, db: Session = Depends(get_db)):
      AuthService(db).reset_password(body); return ApiResponse.ok(None)

  @router.post("/change-password")
  def change(body: ChangePasswordRequest, current=Depends(get_current_user),
             db: Session = Depends(get_db)):
      AuthService(db).change_password(current, body); return ApiResponse.ok(None)

Register the router in app/main.py: app.include_router(auth.router, prefix="/api/auth").

--- ENDPOINT BEHAVIOR ---

POST /api/auth/login
  - Query user by email. If not found: raise 401 (never reveal whether email exists).
  - verify_password(body.password, user.password_hash). If false: 401, log FAILURE.
  - If user.status != 'ACTIVE': 403 "Account is deactivated."
  - Create access + refresh tokens. Persist refresh token hash to refresh_tokens.
  - Return LoginResponse with requires_password_change = user.must_change_password.
  - Audit: log LOGIN_SUCCESS or LOGIN_FAILURE.

POST /api/auth/refresh
  Body: { "refreshToken": "..." }
  Validate token in refresh_tokens (not expired, not revoked). Return a new access token.

POST /api/auth/logout
  Delete the refresh token record from DB.

POST /api/auth/forgot-password
  ALWAYS return 200 { success: true, message: "If this email exists, a reset link will be sent." }
  If user found: generate a UUID token, save to password_reset_tokens (expires 1 hr).
  Log the reset URL to the console (stub — email is wired in STEP 6.1).

POST /api/auth/reset-password
  Validate token: exists, used=False, expires_at > now.
  Call validate_password(new_password).
  Set user.password_hash = hash_password(new_password). Set must_change_password = False.
  Mark token used. Audit: PASSWORD_RESET_COMPLETED.

POST /api/auth/change-password
  verify_password(current_password, user.password_hash) — 400 if false.
  validate_password(new_password). New password must differ from the current one.
  Update hash. Set must_change_password = False. Do NOT invalidate the current session.
```

### STEP 1.2 — Frontend: Auth Pages ❌ Build from scratch

```
Feature groups: AUT-01
Tasks covered: Login/logout · Forgot password · Change password · Force password change on first login

Read SYSTEM.md in the .claude folder first, then do the following.

Build the auth feature (features/auth/) with React Hook Form. All pages are new.

Page: /login  (src/features/auth/LoginPage.tsx, in AuthLayout)
  - useForm<{ email: string; password: string }>() with RHF rules (email valid, password required)
  - "Remember me" checkbox (persist email only — never the password)
  - Submit → POST /api/auth/login → store result via useAuth().login(...)
  - If response.data.requiresPasswordChange === true → navigate('/change-password')
    else navigate by role: ADMIN→'/admin/dashboard', MANAGER→'/dashboard', USER→'/dashboard'
  - Generic error "Invalid email or password." (never reveal whether the email exists)
  - "Forgot password?" link → /forgot-password

Page: /forgot-password  (AuthLayout)
  - Single email field, RHF (built-in validation)
  - POST /api/auth/forgot-password
  - Always show: "If this email exists, you will receive a reset link." (no error on failure)

Page: /reset-password  (AuthLayout)
  - Read ?token= from useSearchParams()
  - Fields: newPassword, confirmPassword (must match)
  - RHF live checklist: 8–32 chars, 1 uppercase, 1 digit, 1 special char
  - POST /api/auth/reset-password { token, newPassword }
  - Success → navigate('/login') with toast "Password reset successfully."
  - 400 → "This link is invalid or has expired." + link back to /forgot-password

Page: /change-password  (AppLayout, protected)
  - Fields: currentPassword, newPassword, confirmPassword
  - If the auth store has mustChangePassword === false → navigate('/dashboard')
  - POST /api/auth/change-password { currentPassword, newPassword }
  - Success → set store mustChangePassword=false, navigate('/dashboard')
  - While mustChangePassword===true, the router guard keeps the user on this page.

Logout: in TopHeader avatar dropdown → call store.logout() (also POST /api/auth/logout)
  then navigate('/login'). One click, no confirmation.
```

### STEP 1.3 — Backend: App Configuration & Email Service ❌ Build from scratch

```
Feature groups: CFG-01
Tasks covered: RBAC/permissions · Master data (job titles, rating scale) · Email config (SMTP, templates, triggers)

Read SYSTEM.md in the .claude folder first, then do the following.

Build config management and email infrastructure. All files are new.

Files to create:
  app/api/admin_config.py               # APIRouter, prefix /api/admin
  app/services/config_service.py
  app/services/email_service.py
  app/schemas/request/config.py         # SmtpConfig/EmailTemplate/RatingScale requests
  app/schemas/response/config.py        # corresponding responses

--- EMAIL SERVICE (app/services/email_service.py) ---

Use stdlib smtplib + email.message, loading credentials dynamically from the smtp_config
DB row so admins can change SMTP at runtime without a restart.

  import smtplib
  from email.message import EmailMessage

  class EmailService:
      def __init__(self, db: Session):
          self.db = db

      def send(self, trigger_event: str, recipient_email: str, variables: dict[str, str]):
          # 1. Load SmtpConfig row. If absent → log warning and return.
          # 2. Load active EmailTemplate by trigger_event. If absent → log warning and return.
          # 3. Check NotificationRule.is_enabled for trigger_event. If False → return.
          # 4. Replace {{key}} placeholders in subject and body_html.
          # 5. Build an EmailMessage (HTML body) and send via smtplib.SMTP:
          #      with smtplib.SMTP(cfg.host, cfg.port) as s:
          #          if cfg.use_tls: s.starttls()
          #          s.login(cfg.username, cfg.password)
          #          s.send_message(msg)
          # 6. Catch SMTPException → log, do NOT re-raise (non-critical path).
          ...

Call EmailService.send(...) via FastAPI BackgroundTasks so request handlers don't block.

--- ENDPOINTS (app/api/admin_config.py) ---

All require ADMIN — add `current = Depends(require_roles("ADMIN"))` to each handler
(or put the dependency on the router: APIRouter(dependencies=[Depends(require_roles("ADMIN"))])).

  GET  /api/admin/config/smtp                  → SmtpConfigResponse (mask password)
  PUT  /api/admin/config/smtp                  → upsert smtp_config row
  POST /api/admin/config/smtp/test             → send a test email to the current admin

  GET  /api/admin/config/rating-scale          → list[RatingScaleResponse]
  PUT  /api/admin/config/rating-scale          → bulk replace all 5 levels

  GET  /api/admin/email-templates              → list[EmailTemplateResponse]
  POST /api/admin/email-templates              → create
  GET  /api/admin/email-templates/{id}
  PUT  /api/admin/email-templates/{id}         → update subject / body_html / is_active

  GET  /api/admin/config/notification-rules    → list[NotificationRuleResponse]
  PUT  /api/admin/config/notification-rules    → bulk update

  GET  /api/admin/config/roles                 → fixed role descriptors (read-only)
  GET  /api/admin/config/permissions
    Returns role-level descriptors. Stub:
      { "ADMIN": ["all"], "MANAGER": ["own_team"], "USER": ["self_only"] }

--- SEED DATA (extend app/seed.py) ---

In seed() add:
  Seed rating_scale rows if empty: 1=Beginner, 2=Basic, 3=Intermediate, 4=Advanced, 5=Expert
  Seed email_templates if empty — one per trigger event with placeholder body_html:
    ACCOUNT_CREATED, PASSWORD_RESET, DOCUMENT_ASSIGNED,
    LEARNING_REMINDER, GOAL_SUGGESTED, ASSESSMENT_REVIEWED
```

### STEP 1.4 — Backend: User Management ❌ Build from scratch

```
Feature groups: USM-01
Tasks covered: User list · View activity logs · Lock/unlock · Delete · Create account (auto-password, welcome email)

Read SYSTEM.md in the .claude folder first, then do the following.

Build the User Management module. All files are new.

Files to create:
  app/api/users.py                      # /api/users
  app/api/admin_users.py                # /api/admin/users/{id}/...
  app/services/user_service.py
  app/schemas/request/user.py
  app/schemas/response/user.py

--- SCHEMAS ---

  class PositionBriefResponse(CamelModel):
      position_id: int
      name: str

  class UserResponse(CamelModel):
      user_id: int
      email: str
      full_name: str | None
      avatar_url: str | None
      role: str
      status: str
      positions: list[PositionBriefResponse] = []
      created_at: datetime

  class UserDetailResponse(UserResponse):
      phone: str | None = None
      deactive_type: str | None = None
      deactive_until: datetime | None = None

  class CreateUserRequest(CamelModel):
      email: EmailStr
      role: str                           # ADMIN | MANAGER | USER (validate in service)
      full_name: str | None = None
      career_id: int | None = None
      department_id: int | None = None
      team_id: int | None = None
      position_ids: list[int] = []

  class UpdateUserRequest(CamelModel):
      full_name: str | None = None
      phone: str | None = None
      role: str | None = None
      career_id: int | None = None
      department_id: int | None = None
      team_id: int | None = None
      position_ids: list[int] | None = None

  class DeactivateUserRequest(CamelModel):
      action: str                         # "DEACTIVATE" or "DELETE"
      deactive_type: str | None = None
      duration: int | None = None         # days

  # List filters come in as query params (keyword, status, date_modified, team_id, page, size).

--- ENDPOINTS (app/api/users.py) ---

  router = APIRouter()

  @router.get("")
  def list_users(keyword: str | None = None, status: str | None = None,
                 team_id: int | None = None, page: int = 1, size: int = 20,
                 _: object = Depends(require_roles("ADMIN")),
                 db: Session = Depends(get_db)):
      return ApiResponse.ok(UserService(db).list(keyword, status, team_id, page, size))

  @router.post("", status_code=201)
  def create_user(body: CreateUserRequest, bg: BackgroundTasks,
                  _: object = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
      # Auto-generate a 10-char random password (mixed case + digit + symbol).
      # must_change_password=True, status='ACTIVE'. Hash with hash_password.
      # Save. Schedule EmailService.send("ACCOUNT_CREATED", email, {"password": generated}) on bg.
      # Audit USER_CREATED.
      return ApiResponse.ok(UserService(db).create(body, bg))

  @router.get("/{user_id}")
  def get_user(user_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
      # ADMIN or self only — enforce in the service.
      return ApiResponse.ok(UserService(db).get(user_id, current))

  @router.put("/{user_id}")
  def update_user(user_id: int, body: UpdateUserRequest,
                  current=Depends(get_current_user), db: Session = Depends(get_db)):
      # role / career changes only allowed if current.role == ADMIN — enforce in service.
      return ApiResponse.ok(UserService(db).update(user_id, body, current))

  @router.post("/{user_id}/deactivate-or-delete")
  def deactivate(user_id: int, body: DeactivateUserRequest,
                 current=Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
      # Admin cannot deactivate/delete self → 400 if user_id == current.id.
      UserService(db).deactivate_or_delete(user_id, body, current); return ApiResponse.ok(None)

  @router.post("/{user_id}/reactivate")
  def reactivate(user_id: int, _: object = Depends(require_roles("ADMIN")),
                 db: Session = Depends(get_db)):
      UserService(db).reactivate(user_id); return ApiResponse.ok(None)

  @router.get("/by-team/{team_id}")
  def by_team(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
      # ADMIN or the team's MANAGER (check via TeamSecurity helper).
      return ApiResponse.ok(UserService(db).active_by_team(team_id, current))

--- ADMIN ACTIVITY (app/api/admin_users.py) ---

  router = APIRouter(dependencies=[Depends(require_roles("ADMIN"))])

  @router.get("/{user_id}/activity")
  def activity(user_id: int, page: int = 1, size: int = 20, db: Session = Depends(get_db)):
      # Paginated AuditLog where actor_id = user_id, ordered created_at DESC.
      return ApiResponse.ok(UserService(db).activity(user_id, page, size))

Define a reusable TeamSecurity helper (app/services/team_security.py) with
is_manager_of(db, team_id, user) for clean MANAGER-own-team checks — used across features.
```

### STEP 1.5 — Frontend: Admin User Management ❌ Build from scratch

```
Feature groups: USM-01
Tasks covered: User list · Activity logs · Lock/unlock · Soft delete · Create user

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/admin/users/ under the /admin route group (ADMIN only — AdminLayout guard).
Use the fetch wrapper + RHF (built-in validation). Reflect filters in the URL via useSearchParams.

/admin/users — User list
  Load via fetch in useEffect → GET /api/users?keyword=&status=&teamId=&page=&size=
    (hold rows/loading/error in useState; re-fetch when filters change)
  Table: Avatar · Name · Email · Position · Status badge · Created · Actions(⋯)
  Search (debounced 300ms), Status filter, page-size selector (20/50/100).
  Status badge: ACTIVE (teal), DEACTIVE (gray), DELETED (muted row).
  ⋯ menu: View · Lock/Unlock · Delete. Hide Lock/Delete on the admin's own row.
  "+ New user" → CreateUserModal (RHF): fullName, email (live duplicate check),
    role select, optional position/team. POST /api/users. Temp password is emailed,
    never shown. "Create" and "Create & add another".

/admin/users/[id] — User detail
  Tabs: Profile · Activity Logs.
  Activity Logs: fetch in useEffect → GET /api/admin/users/{id}/activity → timeline, newest first,
    each row expandable to a JSON diff (mask password_hash, reset tokens). Export CSV button.

Lock/Unlock → POST /api/users/{id}/deactivate-or-delete { action:"DEACTIVATE" } / reactivate.
Delete → two-step type-to-confirm (type the user's email) → POST .../deactivate-or-delete
  { action:"DELETE" }.
```

---

## PHASE 2 — Skill Taxonomy & Teams (Sprint 2)

### STEP 2.1 — Backend: Skill Taxonomy ❌ Build from scratch

```
Feature groups: SKL-01
Tasks covered: Career CRUD · Department CRUD · Skillset CRUD + Excel import/export

Read SYSTEM.md in the .claude folder first, then do the following.

Build Career, Department, Skill, and Position modules. All files are new.

Files to create:
  app/api/careers.py        app/services/career_service.py
  app/api/departments.py    app/services/department_service.py
  app/api/skills.py         app/services/skill_service.py
  app/api/admin_positions.py app/services/position_service.py
  app/schemas/request|response/{career,department,skill,position}.py
  app/utils/excel.py                                   # openpyxl helpers

--- CAREER ENDPOINTS (app/api/careers.py) ---

  class CareerRequest(CamelModel):
      name: str
      career_type: str | None = None
      description: str | None = None

  class DepartmentBriefResponse(CamelModel):
      department_id: int
      name: str

  class CareerResponse(CamelModel):
      career_id: int
      name: str
      career_type: str | None
      description: str | None
      status: str
      departments_count: int
      departments: list[DepartmentBriefResponse] = []
      created_at: datetime

  GET    /api/careers                 → filter keyword/status. PageResponse[CareerResponse]
  POST   /api/careers                 → require_roles("ADMIN")
  GET    /api/careers/{id}            → with linked departments
  PUT    /api/careers/{id}            → ADMIN
  DELETE /api/careers/{id}            → ADMIN. 409 if career still has departments.

--- DEPARTMENT ENDPOINTS (app/api/departments.py) ---

  class DepartmentRequest(CamelModel):
      name: str
      career_id: int
      description: str | None = None

  GET    /api/departments?careerId=   → filterable, paginated
  POST   /api/departments             → ADMIN
  GET    /api/departments/{id}
  PUT    /api/departments/{id}        → ADMIN
  DELETE /api/departments/{id}        → 409 if it still has skills

--- SKILL ENDPOINTS (app/api/skills.py) ---

  class SkillRequest(CamelModel):
      name: str
      description: str | None = None
      department_id: int | None = None
      level_descriptions: dict[int, str]            # {1: "...", ..., 5: "..."}
      status: str = "ACTIVE"

  class SkillResponse(CamelModel):
      skill_id: int
      name: str
      description: str | None
      department_id: int | None
      department_name: str | None
      career_name: str | None
      level_descriptions: dict[int, str]
      status: str
      created_at: datetime

  GET    /api/skills?departmentId=&careerId=&keyword=&status=   → paginated
  GET    /api/skills/all                                        → flat list, any auth role
  POST   /api/skills                                            → ADMIN
  GET    /api/skills/{id}
  PUT    /api/skills/{id}                                       → ADMIN
  DELETE /api/skills/{id}                                       → 409 if it has assessments

--- IMPORT / EXPORT (app/utils/excel.py + skills router) ---

POST /api/skills/import          → ADMIN. multipart/form-data (.xlsx via UploadFile)
  Expected columns:
    career_name, department_name, skillset_name, description,
    level_1, level_2, level_3, level_4, level_5
  Logic: per row, get_or_create Career → get_or_create Department → upsert Skill by name.
  Return summary { created, updated, skipped }.
  Parse with openpyxl:  wb = openpyxl.load_workbook(file.file); ws = wb.active

GET /api/skills/export           → ADMIN.
  Build an .xlsx with openpyxl, write to an io.BytesIO, and return a StreamingResponse with
    media_type "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    headers={"Content-Disposition": 'attachment; filename="skills.xlsx"'}

--- POSITION CRUD (app/api/admin_positions.py) ---

  class PositionRequest(CamelModel):
      name: str
      required_skills: list[dict]          # [{"skillId": 1, "minLevel": 3}]

  router = APIRouter(dependencies=[Depends(require_roles("ADMIN"))])  # prefix /api/admin/positions
    GET    /api/admin/positions
    POST   /api/admin/positions
    PUT    /api/admin/positions/{id}
    DELETE /api/admin/positions/{id}
```

### STEP 2.2 — Backend: Team Management ❌ Build from scratch

```
Feature groups: TEM-01
Tasks covered: Team CRUD · Member management · View team list/details · Member profile/notes/logs

Read SYSTEM.md in the .claude folder first, then do the following.

Build Team and TeamMember modules. All files are new.

Files to create:
  app/api/teams.py            app/services/team_service.py
  app/api/team_members.py     app/services/team_member_service.py
  app/schemas/request|response/{team,team_member}.py
  app/services/team_security.py                          # is_manager_of helper (if not yet)

--- TEAM ENDPOINTS (app/api/teams.py) ---

  class TeamRequest(CamelModel):
      name: str
      description: str | None = None
      department_id: int | None = None

  class TeamResponse(CamelModel):
      team_id: int
      name: str
      description: str | None
      department_id: int | None
      department_name: str | None
      status: str
      member_count: int
      created_at: datetime

  GET    /api/teams                       — ADMIN: all; MANAGER: own teams. Paginated.
  POST   /api/teams                       — ADMIN, MANAGER. Create.
  GET    /api/teams/{id}                  — ADMIN or the team's MANAGER.
  PUT    /api/teams/{id}                  — ADMIN or the team's own MANAGER.
  DELETE /api/teams/{id}                  — ADMIN. Soft delete; set team_id=NULL / left_at
                                            for active members.
  POST   /api/teams/{id}/managers/{userId}    — assign manager
  DELETE /api/teams/{id}/managers/{userId}    — remove manager

--- TEAM MEMBER ENDPOINTS (app/api/team_members.py) ---

  class AddMemberByTeamRequest(CamelModel):
      team_id: int
      email: EmailStr
      position_id: int | None = None

  class AddMemberByUserRequest(CamelModel):
      user_id: int
      assignments: list[dict]              # [{"teamId": 1, "positionId": 2}]

  class TeamMemberResponse(CamelModel):
      id: int
      user_id: int
      email: str
      full_name: str | None
      team_id: int
      team_name: str
      position_id: int | None
      position_name: str | None
      note: str | None
      joined_at: datetime
      left_at: datetime | None

  GET    /api/team-members?teamId=&userId=    — paginated
  POST   /api/team-members/by-user            — add user to one or more teams
          Before inserting: if the user already has an active record (left_at IS NULL)
          in another team, set that record's left_at = now() first (single-team invariant).
  POST   /api/team-members/by-team            — add member by email (404 if user not found)
  PUT    /api/team-members/{id}               — update position only
  DELETE /api/team-members/{id}               — set left_at = now() (soft remove)

Member detail (on the teams router for clean RBAC at the team scope):
  GET  /api/teams/{id}/members/{userId}
    Returns: full UserDetailResponse + assessment summary stub (empty list for now).
  POST /api/teams/{id}/members/{userId}/notes
    Body: { "content": "..." }. APPEND a note (append-only per TEM-03 — store in member_notes).
    Auth: MANAGER (own team), ADMIN.
  GET  /api/teams/{id}/members/{userId}/logs
    Paginated AuditLog entries related to this user's team membership.
    Auth: MANAGER (own team), ADMIN.
```

### STEP 2.3 — Frontend: Skill Taxonomy Pages ❌ Build from scratch

```
Feature groups: SKL-01
Tasks covered: Career CRUD · Department CRUD · Skillset CRUD + Excel import/export

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/admin/taxonomy/ under /admin (ADMIN only). Use the fetch wrapper + RHF (built-in validation).

/admin/taxonomy — three-panel layout
  Left — Careers:
    fetch in useEffect → GET /api/careers
    Cards: name, careerType, department count. "Add Career" → CareerFormModal.
    Edit / Delete (409 guard: if it has departments, toast the error).
    Click a career → setSelectedCareerId → filters the center panel.

  Center — Departments (filtered by selectedCareerId):
    fetch → GET /api/departments?careerId=x (re-fetch when selectedCareerId changes)
    Same card pattern. Click → setSelectedDeptId → filters the right panel.

  Right — Skills (filtered by selectedDeptId):
    fetch → GET /api/skills?departmentId=x (re-fetch when selectedDeptId changes)
    Table: Name, Status badge, Actions (Edit, Delete).
    "Add Skill" → SkillFormModal.
    Import: file input (.xlsx) → POST /api/skills/import → toast summary.
    Export: GET /api/skills/export → trigger download (blob).

  CareerFormModal: name, careerType, description. POST/PUT /api/careers[/{id}]
  DepartmentFormModal: name, description, careerId (prefilled). POST/PUT /api/departments[/{id}]
  SkillFormModal: name, description, departmentId (prefilled), status,
    levelDescriptions — 5 text inputs (Level 1–5). POST/PUT /api/skills[/{id}]

All writes call the fetch wrapper, then re-fetch the affected list(s) on success.
Add a "Taxonomy" link to the admin nav (ADMIN only).
```

### STEP 2.4 — Frontend: Team Management Pages ❌ Build from scratch

```
Feature groups: TEM-01
Tasks covered: Team CRUD · Member management · Team list & details · Member profile, notes, change logs

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/teams/. Use the fetch wrapper + RHF (built-in validation).
ADMIN sees all teams. MANAGER sees only their own. USER sees a read-only view.

/teams — Team list
  fetch in useEffect → GET /api/teams
  Cards: name, department, status, memberCount, createdAt.
  ADMIN: "Create Team" → CreateTeamModal (name, description, departmentId).
    POST /api/teams, then POST /api/teams/{id}/managers/{userId} to assign a manager.
  Card → link to /teams/:id.

/teams/:id — Team detail
  fetch in useEffect → GET /api/teams/{id} (re-fetch when id changes)
  Header: name, department, status, memberCount.
  Manager section: current manager + "Change Manager" (ADMIN) → user search →
    POST /api/teams/{id}/managers/{userId}.
  Members table (fetch → GET /api/team-members?teamId=):
    Columns: Avatar+Name, Position (inline-edit → PUT /api/team-members/{id}),
             Joined, Actions.
    "Add Member" → POST /api/team-members/by-team { teamId, email, positionId }.
    Remove → DELETE /api/team-members/{id}.
    Click row → MemberDetailDrawer.

  MemberDetailDrawer (slide-over):
    Profile tab: name, email, positionName, avatar (GET /api/teams/{id}/members/{userId}).
    Notes tab: append-only list + textarea. Save → POST /api/teams/{id}/members/{userId}/notes.
      Label: "Visible to managers and admins only."
    Change Log tab: GET /api/teams/{id}/members/{userId}/logs → timeline.
```

### STEP 2.5 — Backend: AI-06 Auto-Generate Skill Taxonomy ❌ Build from scratch

```
Feature groups: AI-06
Tasks covered: Admin describes career/dept → AI suggests hierarchy · Admin reviews/imports

Read SYSTEM.md in the .claude folder first, then do the following.

Build AI-06. All files are new. Uses the Anthropic Python SDK to call Claude.

Files to create:
  app/api/ai.py                         # will grow with more AI endpoints in later steps
  app/services/ai_service.py
  app/services/claude_client.py         # thin wrapper around the Anthropic SDK
  app/schemas/request|response/ai_taxonomy.py

--- CLAUDE CLIENT (app/services/claude_client.py) ---

  import anthropic
  from app.core.config import settings
  from app.core.exceptions import ApiException

  class ClaudeClient:
      def __init__(self):
          self._client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

      def complete_json(self, system: str, user: str, max_tokens: int = 2000) -> str:
          try:
              msg = self._client.messages.create(
                  model=settings.anthropic_model,
                  max_tokens=max_tokens,
                  system=system,
                  messages=[{"role": "user", "content": user}],
              )
              return msg.content[0].text
          except anthropic.APIError:
              raise ApiException(503, "AI service unavailable", "AI_UNAVAILABLE")

Centralize the 503 behavior here so every /api/ai/* endpoint degrades gracefully
when Claude is unreachable (per the global AI fallback rule).

--- SCHEMAS ---

  class GenerateTaxonomyRequest(CamelModel):
      description: str

  class SkillsetSuggestion(CamelModel):
      name: str
      level_descriptions: dict[int, str]

  class DepartmentSuggestion(CamelModel):
      name: str
      skillsets: list[SkillsetSuggestion]

  class TaxonomyResponse(CamelModel):
      career: dict[str, str]               # { name, description }
      departments: list[DepartmentSuggestion]

  class ImportTaxonomyRequest(CamelModel):
      career: dict[str, str]
      departments: list[dict]

  class ImportTaxonomyResult(CamelModel):
      created_careers: int
      created_departments: int
      created_skills: int
      skipped_existing: int

--- ENDPOINTS (app/api/ai.py) ---

  router = APIRouter()   # included with prefix /api/ai

  @router.post("/generate-taxonomy")
  def generate(body: GenerateTaxonomyRequest, _: object = Depends(require_roles("ADMIN")),
               db: Session = Depends(get_db)):
      return ApiResponse.ok(AiService(db).generate_taxonomy(body.description))

  @router.post("/generate-taxonomy/import")
  def import_taxonomy(body: ImportTaxonomyRequest, _: object = Depends(require_roles("ADMIN")),
                      db: Session = Depends(get_db)):
      return ApiResponse.ok(AiService(db).import_taxonomy(body))

--- AiService.generate_taxonomy(description) ---

  system = ("You are a skills taxonomy expert. Return ONLY valid JSON, "
            "no markdown, no explanation.")
  user = (f"Generate a skill taxonomy for: {description}.\n"
          'Return JSON in this exact format: '
          '{ "career": { "name": "...", "description": "..." }, '
          '"departments": [{ "name": "...", "skillsets": '
          '[{ "name": "...", "levelDescriptions": '
          '{ "1": "...", "2": "...", "3": "...", "4": "...", "5": "..." } }] }] }')

  text = ClaudeClient().complete_json(system, user)
  Parse with json.loads(text); on JSONDecodeError → raise ApiException(502, "AI returned invalid JSON").

AiService.import_taxonomy(body):
  Reuse Career/Department/Skill services (get_or_create by name).
  Wrap in a single DB transaction so all upserts succeed or roll back together.
```

### STEP 2.6 — Frontend: AI-06 Taxonomy Generator UI ❌ Build from scratch

```
Feature groups: AI-06
Tasks covered: Admin describes career/dept → AI suggests full skill hierarchy · review, edit, bulk-import

Read SYSTEM.md in the .claude folder first, then do the following.

Add a "✨ Generate with AI" button to the /admin/taxonomy header. It opens a 3-step modal:

Step 1 — Input:
  Textarea "Describe the career or department"
  Placeholder: "e.g. A backend dev team using Python and microservices"
  "Generate" → fetch POST /api/ai/generate-taxonomy { description } (track loading/error in useState)
  Loading: "AI is generating your taxonomy..."
  On success → Step 2 with the response JSON.

Step 2 — Review & Edit:
  Render the returned JSON as an editable tree:
    Career name (text input), Departments (collapsible, editable names),
    Skills under each department (editable), click a skill → edit its 5 level descriptions.
  Add Department / Add Skill / delete-node controls. "Import to system" → Step 3.

Step 3 — Import:
  fetch POST /api/ai/generate-taxonomy/import with the (possibly edited) JSON.
  Toast: "Created X careers, Y departments, Z skills. N skipped."
  Close modal. Re-fetch the taxonomy lists (careers, departments, skills).

If a request fails with 503, show "AI is currently unavailable" and keep the manual
taxonomy CRUD fully usable.
```

---

## PHASE 3 — Skill Assessment + ★ AI-01 Resource Matching (Sprint 3)

### STEP 3.1 — Backend: Skill Assessment Module ❌ Build from scratch

```
Feature groups: SKL-01
Tasks covered: Self-assessment (rate 1–5) · Manager review & modify entries · Assessment change log + export

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. The skill_assessments and assessment_logs tables already exist from the
initial model set (STEP 0.2). If you split migrations per phase, add an Alembic revision now.

--- ALEMBIC MIGRATION (if not already in the initial schema) ---
Create alembic/versions/0006_assessments.py with op.create_table for:

  skill_assessments:
    id BIGINT PK AUTO_INCREMENT, user_id BIGINT NOT NULL, skill_id BIGINT NOT NULL,
    self_score INT, manager_score INT, self_note TEXT, manager_note TEXT,
    assessed_by BIGINT, assessed_at DATETIME, assessment_ai_log JSON,
    created_at/updated_at, UNIQUE(user_id, skill_id),
    FKs → users(id), skills(id), users(id)  (validate 1..5 at the service layer)

  assessment_logs:
    id BIGINT PK, assessment_id BIGINT NOT NULL, changed_by BIGINT NOT NULL,
    field_changed VARCHAR(100), old_value VARCHAR(255), new_value VARCHAR(255),
    changed_at DATETIME, FKs → skill_assessments(id), users(id)

  Indexes: idx_sa_user_id (user_id), idx_sa_skill_id (skill_id).
  ENGINE=InnoDB DEFAULT CHARSET=utf8mb4.

--- ADD NEW CODE ---

SkillAssessment router at /api/assessments:

POST /api/assessments (any authenticated role — self only)
  Body: { skillId: int, selfScore: int, selfNote: str }
  Upsert: if a record exists for (user_id, skill_id) → update + write an assessment_logs row.
  Else → insert. Validate selfScore in 1..5.

GET /api/assessments/my → all assessments for the current user with skill details.

GET /api/assessments/user/{userId}
  Auth: MANAGER (userId in their team), ADMIN.

PUT /api/assessments/{id}/manager-review
  Auth: MANAGER (assessed user in their team), ADMIN.
  Body: { managerScore: int, managerNote: str }
  Update fields. Write assessment_logs + audit_logs.
  NotificationService stub: log "ASSESSMENT_REVIEWED: userId=..., skill=...".

GET /api/assessments/{id}/logs → AssessmentLog entries, changed_at DESC, paginated.
  Auth: assessment owner, their manager, admin.

GET /api/assessments/export
  Scoped: USER=own, MANAGER=team, ADMIN=all.
  Build .xlsx with openpyxl: employee_name, skill_name, department_name, career_name,
  self_score, manager_score, assessed_at. Return a StreamingResponse attachment.

GET /api/profile/assessment-history → current user's assessments, updated_at DESC.
```

### STEP 3.2 — Backend: Project CRUD + Skill Requirements ❌ Build from scratch

```
Feature groups: PRJ-01
Tasks covered: Project CRUD (name, dates, customer, status lifecycle) · Define required skills per project

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. The projects / project_skill_requirements / project_members tables exist
from STEP 0.2 (or add an Alembic revision 0007_projects now).

--- ALEMBIC MIGRATION (if not already in initial schema) ---

  projects:
    id, name VARCHAR(255) NOT NULL, description TEXT, customer VARCHAR(255),
    start_date DATE, end_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'PLANNING'   (PLANNING/ACTIVE/CLOSED/ARCHIVED),
    created_by BIGINT, created_at/updated_at, deleted_at, FK → users(id)

  project_skill_requirements:
    id, project_id BIGINT NOT NULL, skill_id BIGINT NOT NULL,
    min_level INT NOT NULL, is_required TINYINT(1) DEFAULT 1,
    UNIQUE(project_id, skill_id), FKs → projects(id), skills(id)

  project_members:
    id, project_id BIGINT NOT NULL, user_id BIGINT NOT NULL, project_role VARCHAR(255),
    join_date DATE, out_date DATE, ai_matched TINYINT(1) DEFAULT 0,
    created_at, FKs → projects(id), users(id)

  Indexes: idx_projects_status, idx_pm_project_id, idx_pm_user_id.
  (Validate min_level / scores 1..5 at the service layer, not via CHECK, for TiDB portability.)

--- ADD NEW CODE ---

Project router at /api/projects:

  GET   /api/projects (ADMIN: all; MANAGER: own). Filter: keyword, status. Paginated.
  POST  /api/projects { name, description, customer, startDate, endDate }. Default PLANNING.
  GET   /api/projects/{id}
  PUT   /api/projects/{id}
  PATCH /api/projects/{id}/status { status }
    Forward-only lifecycle PLANNING→ACTIVE→CLOSED→ARCHIVED.
    Raise ApiException(400) on backward transitions.
  DELETE /api/projects/{id} (ADMIN only) — soft delete (set deleted_at).

  Skill requirements:
  GET    /api/projects/{id}/skills
  POST   /api/projects/{id}/skills { skillId, minLevel, isRequired }
  PUT    /api/projects/{id}/skills/{skillId}
  DELETE /api/projects/{id}/skills/{skillId}

  Staff endpoints:
  GET /api/my-projects → projects where the current user is in project_members (out_date IS NULL).
  GET /api/projects/{id}/members → project_members with user details.
    Auth: any project member, MANAGER, ADMIN.
```

### STEP 3.3 — Backend: ★ AI-01 Smart Resource Matching ❌ Build from scratch

```
Feature groups: AI-01 ⭐ PRIORITY
Tasks covered: AI scoring engine (match % algorithm) · Ranked candidate list · Skill gap highlight · One-click allocate · Admin cross-team view

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. ★ PRIORITY FEATURE. Follow Section 12 of SYSTEM.md exactly.
Requires skill_assessments (STEP 3.1) and project_skill_requirements (STEP 3.2).
Add to the existing app/api/ai.py router.

--- NO DB CHANGES REQUIRED ---

POST /api/ai/resource-match
  Auth: MANAGER (scoped to own team), ADMIN (pass teamId, or omit for all teams)
  Body: { projectId: int, teamId: int | None }

  a) Fetch all ProjectSkillRequirement for projectId.
     If empty → raise ApiException(400, "This project has no skill requirements defined.").

  b) Build the candidate pool:
     MANAGER → users with an active TeamMember (left_at IS NULL) in the manager's team.
     ADMIN + teamId → same for that team.
     ADMIN without teamId → all users where status = 'ACTIVE'.

  c) Per candidate, compute in a single SQL query (NOT N+1 in a Python loop):
     For each required skill:
       effective_level = COALESCE(sa.manager_score, sa.self_score, 0)
       (LEFT JOIN skill_assessments sa ON sa.user_id = candidate AND sa.skill_id = req.skill_id)
     match_score = SUM(LEAST(effective_level, req.min_level)) / SUM(req.min_level) * 100
     matched_skills = requirements where effective_level >= min_level
     missing_skills = requirements where effective_level < min_level
     current_project_count = COUNT(project_members WHERE user_id = candidate AND out_date IS NULL)

  d) Sort by match_score DESC.

  Response per candidate:
    { userId, fullName, userAvatar,
      positionName: str | None,
      teamName: str,
      matchScore: float (round to 1 decimal),
      matchedSkills: [{ skillId, skillName, userLevel, requiredLevel }],
      missingSkills:  [{ skillId, skillName, userLevel, requiredLevel }],
      currentProjectCount: int }

  NOTE: this endpoint does NOT call Claude. Pure SQLAlchemy/SQL + Python logic
  (so it must keep working even when the Anthropic API is down — do not gate it on AI).

POST /api/ai/resource-match/allocate
  Auth: MANAGER (own team only), ADMIN
  Body: { projectId: int, userId: int, projectRole: str, joinDate: date }
  Verify the project is not CLOSED or ARCHIVED → ApiException(400) if so.
  Verify a MANAGER allocates only from their own team → 403 otherwise.
  Insert project_members with ai_matched = True. Return the created record with user details.
```

### STEP 3.4 — Frontend: Skill Assessment Pages ❌ Build from scratch

```
Feature groups: SKL-01 · AUT-01
Tasks covered: SKL-01: Self-assessment · Manager review | AUT-01: Assessment history

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/assessments/. Use the fetch wrapper + RHF (built-in validation).

1. Self-assessment slide-over (SKL-05):
   Skill picker organized Career → Department → Skillset (fetch → GET /api/skills/all).
   1–5 slider; show the matching levelDescription (from GET /api/admin/config/rating-scale +
   the skill's own level_descriptions). Optional note.
   Submit → POST /api/assessments { skillId, selfScore, selfNote }.
   On success: re-fetch the "My Skills" list.
   Add an AI-05 "Ask AI" button per skill → opens the assessment-assistant chat (STEP 5.5).

2. /assessments — My Skills page:
   fetch in useEffect → GET /api/assessments/my
   Cards: skillName, departmentName, selfScore, managerScore badge (if set), assessedAt, Edit.

3. /team/assessments — Team review (MANAGER, ADMIN; RoleGuard):
   Fetch team via GET /api/users/by-team/{teamId}, then assessments per user.
   Table: member, skill, selfScore, managerScore, updated, Actions.
   "Review" → ReviewModal: selfScore (read-only), managerScore input, managerNote →
     PUT /api/assessments/{id}/manager-review.
   "History" → GET /api/assessments/{id}/logs → timeline modal.
   "Export" → GET /api/assessments/export → download .xlsx.

4. Profile "Assessment History" tab:
   fetch in useEffect → GET /api/profile/assessment-history. Table: skill, self, manager, date.
```

### STEP 3.5 — Frontend: Projects + ★ AI-01 Resource Matching UI ❌ Build from scratch

```
Feature groups: PRJ-01 · AI-01 ⭐ PRIORITY
Tasks covered: PRJ-01: Project CRUD · Required skills | AI-01: Ranked candidates · Gap highlight · One-click allocate · Admin cross-team view

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/projects/. Use the fetch wrapper + RHF (built-in validation).

/projects — Project list
  fetch in useEffect → GET /api/projects
  Cards: name, customer, status badge, date range, memberCount.
  Status badge colors (per SYSTEM design): PLANNING, ACTIVE, CLOSED, ARCHIVED.
  "New Project" → CreateProjectModal (name required, customer, description, startDate, endDate)
    → POST /api/projects → navigate to /projects/:id.
  USER sees a read-only /my-projects (fetch → GET /api/my-projects).

/projects/:id — Project detail (3 tabs):

  Tab "Required Skills":
    fetch → GET /api/projects/{id}/skills
    List: skillName, minLevel badge, isRequired toggle, delete.
    "Add Skill" → skill search (GET /api/skills/all) + minLevel 1–5 + isRequired.
    POST/DELETE /api/projects/{id}/skills[/{skillId}].

  Tab "Members":
    fetch → GET /api/projects/{id}/members
    Table: avatar+name, projectRole, joinDate, outDate, "Release".
    Release: DELETE /api/projects/{id}/members/{userId} (sets outDate=today).

  ★ Tab "AI Match" (priority — must be fully functional):
    If no skills defined: callout "Define required skills first."
    "Find Matches" → fetch POST /api/ai/resource-match { projectId } (track loading/error in useState)
    Loading: "Scanning team members..."
    Ranked candidate cards: rank, avatar+name, position, teamName,
      matchScore as a large colored % (green ≥80, amber ≥50, red <50),
      matchedSkills (green pills), missingSkills (red pills), currentProjectCount.
    "Allocate" per card → inline form (projectRole + joinDate) →
      POST /api/ai/resource-match/allocate → re-fetch members, switch to Members tab, toast.

  Status change: dropdown on the header → PATCH /api/projects/{id}/status
    (disable invalid transitions; explain consequences before confirming).
```

---

## PHASE 4 — Dashboard, Reporting & Gap Analysis (Sprint 4)

### STEP 4.1 — Backend: Profile + Personal Dashboard ❌ Build from scratch

```
Feature groups: AUT-01 · DSH-01
Tasks covered: AUT-01: Profile update/avatar · settings · team info | DSH-01: Personal radar dashboard, top/focus skills, to-do widget

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. Profile fields (phone, notification_email, language) are already on the
User model from STEP 0.2; if you split migrations, ensure they exist via an Alembic revision.

--- ADD NEW CODE ---

Profile router at /api/profile (any authenticated role):
  GET  /api/profile → the current user's record.
  PUT  /api/profile { fullName, phone } (email/role/positions NOT editable here).
  POST /api/profile/avatar
    UploadFile via python-multipart. Validate jpg/png/webp, max 2 MB.
    Upload to Cloudflare R2: storage.put_object(key=f"avatars/{userId}/{uuid4().hex}.{ext}", ...).
    Set users.avatar_url = storage.public_url(key). Delete the old object (storage.delete_object).
  GET/PUT /api/profile/settings → { notificationEmail: bool, language: str }
  GET /api/profile/assessment-history → own assessments, updated_at DESC.
  GET /api/profile/team → { teamId, teamName, managerName, managerAvatar,
    teammates: [{ userId, fullName, avatarUrl, topSkills: [{ skillName, selfScore }] }] }
    topSkills = top 3 by self_score DESC.

Dashboard router at /api/dashboard:
  GET /api/dashboard/personal → {
    radarChartData: [{ skillName, departmentName, selfScore, managerScore }],
    topSkills: top 5 by COALESCE(managerScore, selfScore) DESC,
    focusSkills: skills where effective score <= 2,
    todoReminders: {
      incompleteDocuments: [],  # empty until document_assignments exists
      pendingGoals: []          # empty until development_goals exists
    }
  }
```

### STEP 4.2 — Backend: Team Dashboard & Exports ❌ Build from scratch

```
Feature groups: DSH-01
Tasks covered: Team skill matrix · Export profile PDF · Export team matrix Excel/CSV

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. No DB changes required.

Add to the dashboard router:

GET /api/dashboard/team-matrix (ADMIN, MANAGER)
  Query: teamId (ADMIN required; MANAGER auto-uses own team), skillId, minLevel, memberName.
  Returns:
    members: [{ userId, fullName, avatarUrl, positionName }]
    skills:  [{ skillId, skillName, departmentName }]
    scores:  [{ userId, skillId, selfScore, managerScore }]
    skillCoverage: [{ skillId, coveragePercent }]   # % of members with effective score >= 3

GET /api/dashboard/completion-rate (ADMIN, MANAGER)
  Query: teamId. Empty list until document_assignments exists.
  Otherwise: [{ userId, fullName, assignedCount, completedCount, completionPercent }],
             teamAveragePercent.

Export router at /api/export:

GET /api/export/profile/pdf?userId= (any role for own; MANAGER/ADMIN for others)
  Build the PDF with reportlab (canvas / platypus):
    name, position(s), team, an assessment table (skill, dept, self, manager, date),
    top 5 skills, a footer "Generated on {date} by {actor}".
  Return a StreamingResponse, media_type "application/pdf",
    headers Content-Disposition: attachment; filename="profile_{fullName}.pdf".

GET /api/export/team-matrix?teamId=&format=xlsx|csv (ADMIN, MANAGER)
  Rows = members, columns = skills. Cell = "{self}/{manager}" or "—/—".
  xlsx via openpyxl; csv via the stdlib csv module (RFC 4180).
  Return a StreamingResponse attachment. Audit-log with teamId, format, row count.
```

### STEP 4.3 — Frontend: Dashboard Pages ❌ Build from scratch

```
Feature groups: AUT-01 · DSH-01
Tasks covered: AUT-01: Profile (edit, avatar, settings, team info) | DSH-01: Personal dashboard · Team skill matrix · Exports

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/dashboard/ and features/profile/. Recharts for charts.

1. /dashboard — Personal dashboard
   fetch in useEffect → GET /api/dashboard/personal
   Recharts RadarChart from radarChartData (self vs manager polygons + required ring).
   Top Skills list, Focus Skills chips (link to the assessment slide-over),
   To-Do widget from todoReminders. Single API call, target <500ms.

2. /team/matrix — Team Skill Matrix (ADMIN, MANAGER; RoleGuard)
   fetch → GET /api/dashboard/team-matrix (re-fetch when filters change)
   Color-coded grid (members × skills), sticky headers, coverage row at the bottom.
   Filter bar (member search, skill filter, minLevel) → query params (reflected in URL).
   Click a cell → opens the SKL-06 review panel.
   "Export" → GET /api/export/team-matrix?teamId=&format=xlsx → blob download.

3. /profile — Profile page
   GET /api/profile. Editable fullName/phone → PUT /api/profile.
   Avatar upload → POST /api/profile/avatar (multipart), initials fallback.
   Tabs: Assessment History (GET /api/profile/assessment-history),
         Team (GET /api/profile/team),
         Settings (notification toggle + language select → PUT /api/profile/settings).
   "Export My Profile (PDF)" → GET /api/export/profile/pdf → blob download.
```

### STEP 4.4 — Backend: AI-02 Skill Gap Analysis ❌ Build from scratch

```
Feature groups: AI-02
Tasks covered: Compare employee vs position required skills · Prioritised gap report · Team-wide gap analysis

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. No Claude API needed — pure DB computation. Add to app/api/ai.py.

GET /api/ai/gap-analysis/user/{userId}
  Auth: own user, MANAGER (userId in their team), ADMIN.
  a) Load the user → first position with required_skills.
  b) Read position.required_skills JSON: list of { skillId, minLevel }.
  c) If empty: return { gaps: [], note: "No position requirements defined." }
  d) Per required skill:
     effective_score = manager_score or self_score or 0.
     gap = min_level - effective_score.
     priority: HIGH if gap >= 2, MEDIUM if gap == 1, LOW if gap <= 0.
  e) Sort HIGH → MEDIUM → LOW.
  Returns: { userId, fullName, positionName,
    gaps: [{ skillId, skillName, departmentName, requiredLevel, currentLevel, gap, priority }] }

GET /api/ai/gap-analysis/team/{teamId}
  Auth: MANAGER (own team), ADMIN.
  Run the per-user analysis for each active member (left_at IS NULL).
  Aggregate per skill: belowCount (gap > 0), totalMembers, averageGap. Sort by averageGap DESC.
  Returns: [{ skillId, skillName, belowCount, totalMembers, averageGap }]
```

### STEP 4.5 — Frontend: Skill Gap Analysis UI ❌ Build from scratch

```
Feature groups: AI-02
Tasks covered: Compare profile vs position · Prioritised gap report · Team-wide gap analysis

Read SYSTEM.md in the .claude folder first, then do the following.

1. "Gap Analysis" tab on the profile page:
   fetch in useEffect → GET /api/ai/gap-analysis/user/{userId} (re-fetch when userId changes)
   Horizontal bars per required skill (current vs required) + gap badge HIGH/MEDIUM/LOW.
   If no position: "Set your job position in Profile to see your skill gaps."
   "Add to learning goals" shortcut per HIGH/MEDIUM row.

2. "My Gap Analysis" compact list on the personal dashboard.

3. "Gap Analysis" tab on /teams/:id (MANAGER, ADMIN):
   "Run Analysis" → GET /api/ai/gap-analysis/team/{teamId}
   Recharts BarChart (Y = skills, X = averageGap 0–5) + a table below.

4. Per-member "View Gap" drawer on /team/assessments → GET /api/ai/gap-analysis/user/{userId}.
```

---

## PHASE 5 — Learning, Documents & Remaining AI (Sprint 5)

### STEP 5.1 — Backend: Documents & Assignments ❌ Build from scratch

```
Feature groups: DOC-01..07
Tasks covered: Document library CRUD (PDF/link/video, tag to skill) · Assign to staff/team + deadline · My Upskill · Team learning dashboard

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. The documents / document_assignments tables exist from STEP 0.2
(or add an Alembic revision 0009_documents now):

  documents:
    id, title VARCHAR(500) NOT NULL, description TEXT,
    type VARCHAR(50) (PDF/LINK/VIDEO), url VARCHAR(2000), file_path VARCHAR(1000),
    skillset_tags JSON, ai_tag_suggestions JSON,
    created_by BIGINT, created_at/updated_at, deleted_at, FK → users(id)

  document_assignments:
    id, document_id BIGINT NOT NULL, assigned_to_user_id BIGINT, assigned_to_team_id BIGINT,
    deadline DATE, status VARCHAR(50) DEFAULT 'NOT_STARTED'
      (NOT_STARTED/IN_PROGRESS/COMPLETED/CANCELLED),
    assigned_by BIGINT, assigned_at, completed_at,
    FKs → documents(id), users(id), teams(id). Index idx_da_user_id.

--- ADD NEW CODE ---

Document router at /api/documents:
  GET  /api/documents → paginated; filter type, skillId (in skillset_tags), keyword.
  GET  /api/documents/{id}
  POST /api/documents { title, description, type, url, skillsetTags: list[int] } (ADMIN, MANAGER)
  PUT  /api/documents/{id} (ADMIN or creator)
  DELETE /api/documents/{id} → soft delete (ADMIN or creator)
  POST /api/documents/upload → UploadFile, max 20 MB PDF.
    Upload to Cloudflare R2: storage.put_object(key=f"documents/{uuid4().hex}.pdf", ...).
    Persist the R2 key in documents.file_path; return { filePath: key, url: storage.public_url(key) }.
    After saving: schedule AI-04 extraction via BackgroundTasks (stub log now; impl in 5.4).
  POST /api/documents/{id}/assign { userId, deadline? }
    MANAGER assigns only to own-team members. Create DocumentAssignment + notification stub.
    Block duplicate while an open (NOT_STARTED/IN_PROGRESS) assignment exists.
  POST /api/documents/{id}/assign-team { teamId, deadline? }
    One DocumentAssignment per active member; skip those with an open assignment (idempotent).

My Upskill (any authenticated role):
  GET   /api/my-upskill → own assignments grouped: pending + completed.
  PATCH /api/my-upskill/{assignmentId}/status { status: 'IN_PROGRESS'|'COMPLETED' }
    On COMPLETED: set completed_at = now(). (Does NOT auto-update any skill score.)

Team progress (MANAGER, ADMIN):
  GET  /api/team/learning-progress?teamId=
  POST /api/team/learning-progress/remind { teamId, documentId? }
    48-hour cooldown per (user, document) enforced server-side.
    Send LEARNING_REMINDER. Log to audit_logs.
```

### STEP 5.2 — Backend: Development Goals ❌ Build from scratch

```
Feature groups: SKL-09 · SKL-10
Tasks covered: Development goal (create, track, complete) · Manager suggest goals

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. The development_goals table exists from STEP 0.2 (or add Alembic 0010_goals):

  development_goals:
    id, user_id BIGINT NOT NULL, skill_id BIGINT NOT NULL,
    target_level INT NOT NULL, current_level INT, note TEXT, suggested_by BIGINT,
    status VARCHAR(50) DEFAULT 'IN_PROGRESS' (IN_PROGRESS/COMPLETED/CANCELLED),
    created_at/updated_at, completed_at, FKs → users(id), skills(id), users(id)

--- ADD NEW CODE ---

Goal router at /api/goals:
  GET   /api/goals → own goals with skill details.
  POST  /api/goals { skillId, targetLevel, note } → create IN_PROGRESS.
        Block targets at/below the current level.
  PUT   /api/goals/{id} { note, targetLevel } (owner only, status must be IN_PROGRESS).
  PATCH /api/goals/{id}/complete
        Set status=COMPLETED, completed_at=now().
        Upsert SkillAssessment: set self_score = target_level (log the change).
        (Business Rule 15 from SYSTEM.md.)
  POST  /api/goals/suggest { userId, skillId, targetLevel, note } (MANAGER own team, ADMIN)
        Set suggested_by = current user. Send GOAL_SUGGESTED notification stub.
        Block a duplicate open suggestion for the same (user, skill).
  PATCH /api/goals/{id}/accept → user accepts (keep IN_PROGRESS).
  PATCH /api/goals/{id}/reject → status = CANCELLED.
  GET   /api/goals/team/{teamId} (MANAGER own team, ADMIN) → IN_PROGRESS goals for the team.
```

### STEP 5.3 — Backend: Project Resource Allocation ❌ Build from scratch

```
Feature groups: PRJ-03..06
Tasks covered: Resource allocation (assign staff, role, dates, release) · Staff views · Project dashboard

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. projects / project_members already exist from STEP 3.2. No DB changes.

Add to the project router at /api/projects:

POST /api/projects/{id}/members { userId, projectRole, joinDate }
  Auth: ADMIN; MANAGER (own team only — 403 otherwise).
  Rule: project status must not be CLOSED or ARCHIVED → ApiException(400) if so.

PUT  /api/projects/{id}/members/{userId} { projectRole, joinDate, outDate }

DELETE /api/projects/{id}/members/{userId}
  Release: set out_date = today. Keep the record.

GET /api/projects/{id}/dashboard (MANAGER assigned, ADMIN)
  Returns: { status, memberCount,
    requiredSkills: [{ skillId, skillName, minLevel, isRequired,
      membersWhoMeetLevel: int, totalActiveMembers: int }] }
  membersWhoMeetLevel = active members (out_date IS NULL) with effective score >= minLevel.
```

### STEP 5.4 — Backend: AI-03 + AI-04 + AI-05 ❌ Build from scratch

```
Feature groups: AI-03 · AI-04 · AI-05
Tasks covered: AI-03 learning paths + auto-assign | AI-04 skill extraction on upload | AI-05 assessment chatbot

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. Add to app/api/ai.py and app/services/ai_service.py.

--- NO DB CHANGES REQUIRED ---

AI-03: POST /api/ai/learning-path { userId: int }
  Auth: MANAGER (own team), ADMIN.
  a) Call AiService.gap_analysis(user_id) internally → HIGH-priority gaps.
  b) Per gap skill: SELECT documents WHERE JSON_CONTAINS(skillset_tags, CAST(:skillId AS JSON)).
     (MySQL/TiDB JSON_CONTAINS via text() / a SQLAlchemy JSON expression.)
  c) Claude call (ClaudeClient.complete_json):
     System: "You are a learning path advisor. Return ONLY valid JSON, no markdown."
     User: "Create a learning path for these gaps: {gaps JSON}.
       Available docs: {docs JSON (title+description only)}.
       Return a JSON array: [{ documentId, title, skillName, suggestedDeadlineDays, rationale }]
       Order by priority. suggestedDeadlineDays = integer days from today."
  d) Parse. actualDeadline = date.today() + timedelta(days=suggestedDeadlineDays).
  Returns: { userId, fullName, recommendedPath: [...with actualDeadline] }

AI-03: POST /api/ai/learning-path/assign { userId, path: [{ documentId, deadline }] }
  Auth: MANAGER, ADMIN. Create DocumentAssignment records. Notification stub.

AI-04: POST /api/ai/extract-skills { documentId: int }
  Auth: ADMIN, MANAGER (document creator).
  a) Load the document. If file_path (R2 object key) is set, fetch the bytes from R2:
       import io
       from pypdf import PdfReader
       from app.utils import storage
       reader = PdfReader(io.BytesIO(storage.get_object_bytes(document.file_path)))
       text = "".join(p.extract_text() or "" for p in reader.pages)
     Truncate to the first 3000 chars.
  b) Fetch all ACTIVE skills: [{ id, name }].
  c) Claude call:
     System: "You are a skills analyst. Return ONLY valid JSON."
     User: "Given this document: {text}. Which of these skills does it cover: {skill names}.
       Return JSON: [{ skillName, confidence: 0.0-1.0, depth: 'INTRODUCTORY'|'INTERMEDIATE'|'ADVANCED' }]"
  d) Map skillNames → ids (case-insensitive). Save to document.ai_tag_suggestions.
  Returns: { documentId, suggestions: [{ skillId, skillName, confidence, depth }] }
  Also run via BackgroundTasks after PDF upload (replaces the STEP 5.1 stub).

PUT /api/documents/{id}/ai-tags { acceptedSkillIds: list[int], rejectedSkillIds: list[int] }
  Merge accepted into skillset_tags. Clear ai_tag_suggestions.

AI-05: POST /api/ai/assessment-assistant/start { skillId: int }
  Auth: any role (own assessment).
  Load skill + level_descriptions. Store the session in a cachetools.TTLCache
  (maxsize=10000, ttl=1800):
    session = { sessionId: uuid4 hex, userId, skillId, conversation: [] }
  Claude system: "You are assessing proficiency in {skillName}. Scale: 1={level1}...5={level5}.
    Ask 3-5 clarifying questions, ONE at a time. When ready, include exactly
    SUGGESTED_SCORE: X in your response."
  Returns: { sessionId, question }

AI-05: POST /api/ai/assessment-assistant/message { sessionId, userMessage }
  Load the session. Append the user message. Call Claude with the full history.
  Regex the response for "SUGGESTED_SCORE: (\\d)"; extract suggestedScore if present.
  Returns: { response, suggestedScore (null until present), isComplete }

Extend POST /api/assessments: add optional sessionId.
  If provided → serialize the session conversation to JSON into
  skill_assessments.assessment_ai_log.
```

### STEP 5.5 — Frontend: Documents, Goals & Learning ❌ Build from scratch

```
Feature groups: DOC · SKL-09/10 · PRJ · AI-03 · AI-04 · AI-05
Tasks covered: Document library, My Upskill, team learning | Goals | Staff project views | Learning path, doc AI tags, chatbot

Read SYSTEM.md in the .claude folder first, then do the following.

Build features/documents/, features/goals/, features/learning/.

/documents — Library (all browse; ADMIN/MANAGER manage)
  Card grid: title, type icon, skillset tags, created by. Filters: type, skill, search.
  "Add Document": title, description, type. PDF → POST /api/documents/upload
    (poll GET /api/documents/{id} for aiTagSuggestions → confirm/reject → PUT .../ai-tags).
    Link/Video → URL. Skill tags multi-select (GET /api/skills/all).
  "Assign" per card → user search OR team select + deadline.

/my-upskill — My Learning (all roles)
  Tabs To Do / Done. Card: title, type icon, deadline badge, status.
  "Start" / "Mark Complete" → PATCH /api/my-upskill/{id}/status.
  "AI Learning Path" → POST /api/ai/learning-path → roadmap modal with rationale →
    "Assign All" → POST /api/ai/learning-path/assign. Graceful 503 fallback.

/goals — Development Goals (all roles)
  List: skill, target, current, progress bar, status. "Add Goal" (skill search + target 1–5).
  Manager-suggested: "Suggested by [Name]" + Accept/Reject.
  "Complete" → PATCH /api/goals/{id}/complete → toast "Assessment updated automatically."

/team/learning — Team Learning (MANAGER, ADMIN)
  Completion table: member, assigned/completed, % bar. "Remind" → POST .../remind.
  Click member → expand to their document list.

AI-05 chat drawer on /assessments:
  "Ask AI" per un-assessed skill. POST /api/ai/assessment-assistant/start on open;
  POST .../message on each send. When suggestedScore arrives: banner +
  "Use this score" to pre-fill the rating.
```

---

## PHASE 6 — Notifications, Config & Hardening (Sprint 6)

### STEP 6.1 — Backend: Notification System ❌ Build from scratch

```
Feature groups: CFG-09
Tasks covered: In-app notifications + wire all email triggers (ACCOUNT_CREATED, DOCUMENT_ASSIGNED, GOAL_SUGGESTED, etc.)

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. EmailService + EmailTemplate exist from STEP 1.3.
The notifications table exists from STEP 0.2 (or add Alembic 0011_notifications):

  notifications:
    id, recipient_id BIGINT NOT NULL, type VARCHAR(100) NOT NULL,
    title VARCHAR(500), body TEXT, related_entity_type VARCHAR(100), related_entity_id BIGINT,
    is_read TINYINT(1) DEFAULT 0, created_at, FK → users(id).
    Index idx_notif_recipient (recipient_id, is_read).

--- ADD NEW CODE ---

1. NotificationService (app/services/notification_service.py):
   create_in_app(recipient_id, type, title, body, related_entity_type, related_entity_id)
     → insert a notifications row (synchronous, fast).
   send_email(trigger_event, recipient_email, variables)
     → check notification_rules.is_enabled; skip if False.
     → load EmailTemplate, replace {{key}} placeholders, call EmailService.send().
   Schedule send_email via BackgroundTasks so callers don't block.

2. Notification router at /api/notifications (any auth):
   GET   /api/notifications → unread for the current user, created_at DESC, paginated.
   PATCH /api/notifications/{id}/read
   PATCH /api/notifications/read-all
   GET   /api/notifications/unread-count → { count: int }

3. Replace all notification stubs with NotificationService calls:
   AssessmentService → ASSESSMENT_REVIEWED ; DocumentService → DOCUMENT_ASSIGNED
   GoalService → GOAL_SUGGESTED ; UserService → ACCOUNT_CREATED
   AuthService → PASSWORD_RESET ; TeamLearningService → LEARNING_REMINDER

4. Scheduled reminder (daily 08:00) with APScheduler:
   In app/main.py startup, start a BackgroundScheduler and register:
     @scheduler.scheduled_job("cron", hour=8)
     def remind_upcoming_deadlines():
         # document_assignments where deadline = tomorrow AND status != 'COMPLETED'
         # → NotificationService.send_email("LEARNING_REMINDER", ...)
   (Use a single scheduler instance; guard against double-start under --reload.)
```

### STEP 6.2 — Backend: Audit Logging ❌ Build from scratch

```
Feature groups: CFG-08
Tasks covered: Audit logs — system-wide change history

Read SYSTEM.md in the .claude folder first, then do the following.

AuditService + audit_logs exist from STEP 1.1 / 0.2.
Ensure audit.log() is called for every action in Section 21 of SYSTEM.md.

Add any missing audit.log() calls across services:

  UserService:          USER_CREATED, USER_UPDATED, USER_DEACTIVATED, USER_REACTIVATED, USER_DELETED
  AssessmentService:    ASSESSMENT_CREATED, ASSESSMENT_UPDATED, ASSESSMENT_MANAGER_REVIEWED
  TeamMemberService:    MEMBER_ADDED, MEMBER_REMOVED, MEMBER_POSITION_CHANGED, MEMBER_NOTE_ADDED
  DocumentService:      DOCUMENT_ASSIGNED, ASSIGNMENT_STATUS_CHANGED, LEARNING_REMINDER_SENT
  ProjectService:       PROJECT_CREATED, PROJECT_UPDATED, PROJECT_STATUS_CHANGED
  ProjectMemberService: MEMBER_ALLOCATED, MEMBER_RELEASED
  SkillService:         SKILL_CREATED, SKILL_UPDATED, SKILL_DELETED
  GoalService:          GOAL_CREATED, GOAL_COMPLETED, GOAL_CANCELLED
  AuthService:          LOGIN_SUCCESS, LOGIN_FAILURE, PASSWORD_RESET_REQUESTED, PASSWORD_RESET_COMPLETED

Each call captures: actor_id, action, entity_type, entity_id, old_data (dict), new_data (dict).
Capture ip_address + user_agent from the FastAPI Request:
  - Pass Request into the service method, or read request.client.host / request.headers
    in the router and forward to audit.log().
Admin browse endpoint:
  GET /api/admin/audit-logs (ADMIN) — filter actor_id, entity_type, entity_id, action,
    from_date, to_date, page, size. Mask password_hash / reset tokens in old/new data.
```

### STEP 6.3 — Frontend: Notifications, Admin Config & Settings ❌ Build from scratch

```
Feature groups: CFG-01..09
Tasks covered: Permission matrix UI · Master data (positions, rating scale) · Email config (SMTP, templates) · Audit logs · Notification bell

Read SYSTEM.md in the .claude folder first, then do the following.

1. Notification bell in the AppLayout TopHeader:
   Poll GET /api/notifications/unread-count every 60s → red badge if > 0.
   Click → dropdown: last 10 (icon by type, title, "X ago", entity link).
   "Mark all read" → PATCH /api/notifications/read-all. "View all" → /notifications.

2. /admin/config (ADMIN only, tabs):
   "SMTP & Email": SMTP form (host, port, username, masked password, from, TLS) +
     "Test Email" → POST /api/admin/config/smtp/test. Email Templates: select event →
     edit subject + body_html (variable chips). Save.
   "Rating Scale": 5 rows (level read-only, label, description). Save.
   "Notification Rules": per-event toggle + reminder frequency. Save.
   "Positions": table + form (name + required skills: skill select + level 1–5).
   "Audit Logs": filterable table; expand a row → old_data / new_data JSON side-by-side.

3. /profile Settings tab:
   Email notifications toggle + language select → PUT /api/profile/settings.
```

---

## PHASE 7 — Phase 2 AI (Sprint 7–8)

### STEP 7.1 — Backend: AI-07 Trend & Attrition Risk ❌ Build from scratch

```
Feature groups: AI-07 · DSH-06
Tasks covered: Skill growth trends · Flag stagnant/misaligned skills · Risk score · Manager threshold alert | Trend analysis

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. Requires historical assessment_logs (3+ months ideal). Add to app/api/ai.py.
No DB changes.

GET /api/ai/trend/{teamId} (MANAGER own team, ADMIN)
  From assessment_logs, group by (user_id, skill_id, month) for the last 12 months.
  Per user+skill: slope = (last_score - first_score) / months_span.
  Direction: IMPROVING (slope > 0.2), DECLINING (slope < -0.2), else STAGNANT.
  Returns: [{ userId, fullName, trends: [{ skillName, direction, slope, dataPoints: [{month, score}] }] }]

GET /api/ai/risk-score/{teamId} (MANAGER own team, ADMIN)
  Per member — 4 binary signals:
    1. scoreStagnation: no improvement in 90 days.
    2. lowCompletion: document completion < 30%.
    3. skillMisalignment: any HIGH gap.
    4. noActiveGoals: no IN_PROGRESS goal.
  riskScore = sum(signals) / 4.0 ; riskLevel: HIGH > 0.7, MEDIUM 0.4–0.7, LOW < 0.4.
  Returns: [{ userId, fullName, riskScore, riskLevel, contributingFactors: list[str] }]

APScheduler weekly job (Mondays 09:00) in app/services/risk_alert_job.py:
  For each team, compute risk. If a member just became HIGH:
    NotificationService.create_in_app(manager.id, "RISK_ALERT", title, body, "USER", userId).
```

### STEP 7.2 — Backend: AI-08 NL Matrix Query ❌ Build from scratch

```
Feature groups: AI-08
Tasks covered: Natural-language matrix query · translate to filters · save named queries

Read SYSTEM.md in the .claude folder first, then do the following.

All files are new. Add to app/api/ai.py.

--- ALEMBIC MIGRATION 0012_saved_queries (if not in initial schema) ---
  saved_queries:
    id, name VARCHAR(255) NOT NULL, query_text TEXT NOT NULL, resolved_filters JSON,
    created_by BIGINT, created_at, FK → users(id).

--- ADD NEW CODE ---

POST /api/ai/matrix-query { query: str, teamId: int | None } (MANAGER, ADMIN)
  a) Claude parse (ClaudeClient.complete_json):
     System: "You are a query parser. Return ONLY valid JSON."
     User: "Parse: '{query}'. Return: { skillFilters: [{ skillName, minLevel }],
       memberNameSearch: null|str, excludeActiveProject: bool, minCompletionRate: null|int }"
  b) Map skillNames → ids (case-insensitive LIKE).
  c) Execute against skill_assessments + teams + project_members.
     Return the same shape as GET /api/dashboard/team-matrix.

POST /api/ai/matrix-query/save { name, queryText, resolvedFilters }
GET  /api/ai/matrix-query/saved → list for the current user
POST /api/ai/matrix-query/run/{id} → re-execute a saved query
```

### STEP 7.3 — Frontend: Phase 2 AI Dashboards ❌ Build from scratch

```
Feature groups: AI-07 · AI-08 · DSH-06
Tasks covered: Trend chart, risk table | NL query bar, saved queries | Growth chart

Read SYSTEM.md in the .claude folder first, then do the following.

/dashboard/team-trend (MANAGER, ADMIN):
  GET /api/ai/trend/{teamId} + GET /api/ai/risk-score/{teamId}.
  Recharts LineChart (X=months, Y=score 1–5, ≤6 skill lines). Direction badges per skill.
  "Team Risk" table: avatar+name, risk badge, contributing-factor tags.

/team/matrix — add an NL search bar above the grid:
  Placeholder "Try: 'React developers above level 3 not on a project'"
  Enter → POST /api/ai/matrix-query → reload matrix. Show parsed filter chips (editable).
  "Save query" → name prompt → POST /api/ai/matrix-query/save. Saved-queries dropdown → re-run.
  If 503: replace the bar with "AI search unavailable — use filters below."

/dashboard — add "My Growth" line chart below the radar (only if data spans > 1 month).
```

---

## Reference: Prompt Template

```
Read SYSTEM.md in the .claude folder first, then do the following.

[Paste the relevant STEP block above]

Additional context:
- The project uses int IDs (not UUID). Do not change this.
- User status: ACTIVE / DEACTIVE / DELETED. Map "lock" → DEACTIVE, "unlock" → ACTIVE.
- Do NOT change existing endpoint paths, schema field names, or response structures
  unless the step explicitly says to.
- For any new DB changes: create a new Alembic revision (alembic revision -m "...").
- Run `pytest` after implementation and fix any failures before finishing.
```

---

## Feature Group → Step Mapping

> Quick reference: which task group is built in which step.

| Group | Steps (BE) | Steps (FE) | Sprint |
|--------------|------------|------------|--------|
| AUT Authentication & Profile | 1.1 · 4.1 | 1.2 · 4.3 | 1 + 4 |
| USM User Management | 1.4 | 1.5 | 1 |
| SKL Skillset Management | 2.1 · 3.1 · 5.2 | 2.3 · 3.4 · 5.5 | 2 + 3 + 5 |
| DOC Upskill Documents | 5.1 | 5.5 | 5 |
| TEM Team Management | 2.2 | 2.4 | 2 |
| PRJ Project Management | 3.2 · 5.3 | 3.5 · 5.5 | 3 + 5 |
| DSH Dashboard & Reporting | 4.1 · 4.2 · 7.1 | 4.3 · 7.3 | 4 + 7 |
| CFG App Configuration | 1.3 · 6.1 · 6.2 | 0.3 · 6.3 | 1 + 6 |
| AI-01 Smart Resource Matching ⭐ | **3.3** | **3.5** | **3** |
| AI-02 Skill Gap Analysis | 4.4 | 4.5 | 4 |
| AI-03 Learning Path | 5.4 | 5.5 | 5 |
| AI-04 Skill Extraction | 5.4 | 5.5 | 5 |
| AI-05 Self-Assessment Chatbot | 5.4 | 5.5 | 5 |
| AI-06 Auto-Generate Taxonomy | 2.5 | 2.6 | 2 |
| AI-07 Team Trend & Risk [P2] | 7.1 | 7.3 | 7 |
| AI-08 NL Matrix Query [P2] | 7.2 | 7.3 | 7 |

## Build Order Summary

| Step | What | When | Blocks |
|------|------|------|--------|
| 0.1 | BE: FastAPI project setup | Day 1 | BE everything |
| 0.2 | BE: SQLAlchemy models + initial Alembic migration | Day 1–2 | BE everything |
| 0.3 | FE: Vite + React project setup | Day 1 | FE everything |
| **1.1** | **BE: Auth (login, refresh, forgot/reset/change-pwd, must_change flag)** | Week 1 | Login flow |
| 1.2 | FE: Login + password pages | Week 1 | App entry |
| **1.3** | **BE: Config + Email service** | Week 1–2 | Notifications |
| **1.4** | **BE: User Management (CRUD + audit activity)** | Week 2 | Team setup |
| 1.5 | FE: Admin User Management | Week 2 | — |
| **2.1** | **BE: Skill Taxonomy (Career/Dept/Skill + Excel, Positions)** | Week 3 | ★ AI-01 |
| **2.2** | **BE: Teams + TeamMembers (notes, left_at, member detail + logs)** | Week 3 | ★ AI-01 |
| 2.3 | FE: Taxonomy pages | Week 3 | — |
| 2.4 | FE: Team pages | Week 3–4 | — |
| 2.5 | BE: AI-06 Taxonomy Generator | Week 4 | — |
| 2.6 | FE: AI-06 UI | Week 4 | — |
| 3.1 | BE: Skill Assessment | Week 5 | ★ AI-01 |
| 3.2 | BE: Project CRUD + Skill Requirements | Week 5 | ★ AI-01 |
| **★ 3.3** | **BE: ★ AI-01 Smart Resource Matching** | **Week 5–6** | **PRIORITY** |
| 3.4 | FE: Assessment pages | Week 5–6 | — |
| **★ 3.5** | **FE: ★ Projects + AI-01 Match UI** | **Week 6** | **PRIORITY** |
| 4.1 | BE: Profile endpoints + Personal Dashboard | Week 7 | — |
| 4.2 | BE: Team Dashboard + Exports | Week 7 | — |
| 4.3 | FE: Dashboard pages | Week 7–8 | — |
| 4.4 | BE: AI-02 Gap Analysis (pure DB) | Week 8 | AI-03 |
| 4.5 | FE: Gap Analysis UI | Week 8 | — |
| 5.1 | BE: Documents + Assignments | Week 9 | AI-03, AI-04 |
| 5.2 | BE: Development Goals | Week 9 | — |
| 5.3 | BE: Project Allocation remaining | Week 9 | — |
| 5.4 | BE: AI-03 + AI-04 + AI-05 | Week 10 | — |
| 5.5 | FE: Documents + Goals + Learning + AI chat | Week 9–10 | — |
| 6.1 | BE: Full Notification System | Week 11 | — |
| 6.2 | BE: Complete Audit Logging | Week 11 | — |
| 6.3 | FE: Notifications + Admin Config + Settings | Week 11–12 | — |
| 7.1 | BE: AI-07 Trend + Risk (Phase 2) | Week 13–14 | — |
| 7.2 | BE: AI-08 NL Query (Phase 2) | Week 15 | — |

## FastAPI Coding Conventions (apply to ALL BE steps)

> Claude Code must follow these patterns in every backend step.

```python
# Router pattern — app/api/example.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.core.deps import require_roles, get_current_user
from app.schemas.common import ApiResponse
from app.services.example_service import ExampleService

router = APIRouter()   # included in main.py with prefix="/api/examples"

@router.post("", status_code=201)
def create_example(body: ExampleRequest,
                   current=Depends(require_roles("ADMIN", "MANAGER")),
                   db: Session = Depends(get_db)):
    return ApiResponse.ok(ExampleService(db).create(body, current))

@router.get("/{example_id}")
def get_example(example_id: int, db: Session = Depends(get_db)):
    return ApiResponse.ok(ExampleService(db).get(example_id))


# Service pattern — app/services/example_service.py
from sqlalchemy.orm import Session
from app.core.exceptions import ApiException
from app.services.audit_service import AuditService

class ExampleService:
    def __init__(self, db: Session):
        self.db = db
        self.audit = AuditService(db)

    def create(self, body: "ExampleRequest", actor) -> "ExampleResponse":
        entity = Example(name=body.name, created_by_id=actor.id)
        self.db.add(entity)
        self.db.flush()                      # populate entity.id before logging
        self.audit.log(actor_id=actor.id, action="EXAMPLE_CREATED",
                       entity_type="Example", entity_id=entity.id,
                       new_data={"name": entity.name})
        self.db.commit()
        self.db.refresh(entity)
        return ExampleResponse.model_validate(entity)

    def get(self, example_id: int) -> "ExampleResponse":
        entity = (self.db.query(Example)
                  .filter(Example.id == example_id, Example.deleted_at.is_(None))
                  .first())
        if entity is None:
            raise ApiException(404, "Example not found", "NOT_FOUND")
        return ExampleResponse.model_validate(entity)


# Query helper — soft delete + scope
def active(query, model):
    return query.filter(model.deleted_at.is_(None))


# MANAGER-own-team check — app/services/team_security.py
class TeamSecurity:
    @staticmethod
    def is_manager_of(db: Session, team_id: int, user) -> bool:
        if user.role == "ADMIN":
            return True
        return (db.query(TeamManager)
                .filter(TeamManager.team_id == team_id,
                        TeamManager.user_id == user.id)
                .first() is not None)
# Use in a dependency or at the top of a service method; raise ApiException(403) if False.


# Pagination helper — app/utils/pagination.py
from app.schemas.common import PageResponse

def paginate(query, page: int | None, size: int | None, mapper) -> PageResponse:
    p = 1 if not page or page < 1 else page
    s = 20 if not size or size < 1 else min(size, 100)
    total = query.count()
    rows = query.offset((p - 1) * s).limit(s).all()
    return PageResponse(items=[mapper(r) for r in rows], page=p, size=s,
                        total_elements=total, total_pages=(total + s - 1) // s)
```

**MySQL / TiDB Cloud rules (follow in every model and migration):**
- Every model: explicit `__tablename__ = "snake_case"`.
- The Alembic op that creates a table sets `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` (pass `mysql_engine`, `mysql_charset`, `mysql_collate` to `op.create_table`).
- JSON columns: use the native MySQL `JSON` type (`sqlalchemy.dialects.mysql.JSON`), mapped to `Mapped[dict]` / `Mapped[list]`.
- Status fields: `VARCHAR(20)` + Python `str` (validate against a Python `Enum` at the service layer) — do NOT use MySQL `ENUM` in DDL.
- Soft delete: every "list active rows" query filters `where deleted_at is null`. Do NOT add a global event/loader filter — admin "show deleted" needs the rows.
- Validate numeric ranges (scores/levels 1..5) at the service layer rather than via `CHECK` constraints (older TiDB clusters ignore `CHECK`).
- Alembic revisions: never edit a revision after it has been applied to any environment — create a new revision to fix mistakes.
- TiDB Cloud requires SSL: the PyMySQL URL includes `ssl_verify_cert=true&ssl_verify_identity=true`.
- TiDB note: foreign keys are enforced as of TiDB 6.6+. On older clusters, FK constraints are defined for documentation but may not be enforced — keep referential integrity at the service layer.

---
