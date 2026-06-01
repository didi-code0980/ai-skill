---
name: env-no-local-python
description: Backend runs via the project venv at backend/.venv (pytest/uvicorn work); bare python is a Store stub
metadata:
  type: project
---

The bare `python` / `python3` commands resolve to the Microsoft Store stub
(`...\WindowsApps\python.exe`) and do NOT work. **But there is now a working virtualenv
at `backend/.venv`** with all deps installed — use its interpreter directly:

```bash
cd backend && ./.venv/Scripts/python.exe -m pytest -q        # tests run offline
./.venv/Scripts/python.exe -m app.seed --demo                # seed
./.venv/Scripts/python.exe -m uvicorn app.main:app --port 8080
```

**How to apply:** to run/verify backend code, call `backend/.venv/Scripts/python.exe`
(NOT bare `python`). Auth tests use an in-memory SQLite DB (a `BigInteger→INTEGER`
compile hook in `tests/test_auth.py` makes BIGINT PKs autoincrement), so they need no
TiDB. Only `alembic upgrade head` / live `uvicorn` need real TiDB creds in `backend/.env`.
Frontend uses `corepack pnpm` (bare `pnpm` isn't on PATH). See [[backend-bootstrap-done]].
