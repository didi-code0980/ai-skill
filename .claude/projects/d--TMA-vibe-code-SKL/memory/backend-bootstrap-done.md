---
name: backend-bootstrap-done
description: Backend bootstrap (plan.md STEP 0.1-0.2) is complete under backend/
metadata:
  type: project
---

The Skill Matrix FastAPI backend was bootstrapped on 2026-05-29 under `backend/`
(plan.md STEP 0.1 + 0.2 / the Backend-Bootstrap prompt). Done: project scaffold,
pydantic-settings config, SQLAlchemy 2.0 session, all **35** ORM models, hand-written
`alembic/versions/0001_initial_schema.py`, idempotent `app/seed.py [--demo]`, health
endpoint, Swagger with injected bearer scheme, offline pytest suite, and `backend/README.md`.

**Key schema decisions (reconciling plan.md vs HLD where they differ):**
- User status uses `ACTIVE/LOCKED/DELETED` — confirmed in `app/core/enums.py` (UserStatus)
  and mandated by `API_CONTRACT.md` §0.3 ("mock + HLD win; plan.md's `DEACTIVE` is outdated —
  do not use"). Earlier note said DEACTIVE; that was wrong. Lock action → status `LOCKED`.
- Taxonomy leaf table is `skillsets` (HLD §8 + bootstrap PART 3), NOT plan.md's `skill`.
- `teams.manager_id` single-manager model (HLD) — no separate `team_managers` join table.
- Logical FKs only (no DB FOREIGN KEY); VARCHAR status (no SQL ENUM); only two hard
  UNIQUE keys: `users.email` and `*_tokens.token_hash`. **Alembic owns the schema —
  never `create_all()`.** PKs are standard BIGINT AUTO_INCREMENT (AUTO_RANDOM noted in
  README as an optional TiDB-only optimization, not used, to keep local-MySQL parity).

Feature endpoints (auth, users, skills, …) are NOT built yet — they come in later
plan.md steps. Runtime verification was not possible here — see [[env-no-local-python]].
