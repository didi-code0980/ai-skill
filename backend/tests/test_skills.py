"""SKL taxonomy tests (SKL-01..04) — pytest + httpx TestClient, offline SQLite.

Covers: career/department/skillset CRUD, delete-with-children blocked (422),
5-level-description rule, name uniqueness within parent, tree shape, import
(auto-creates parents, per-row summary, no dup on re-import), export round-trip,
and RBAC (admin writes; reads open to any authenticated user).
"""
import io

import pytest
from openpyxl import Workbook, load_workbook
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient


@compiles(BigInteger, "sqlite")
def _bigint_as_integer(element, compiler, **kw):  # noqa: ANN001, D401
    return "INTEGER"


import app.db.base  # noqa: F401
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.base import Base
from app.models.career import Career
from app.models.department import Department
from app.models.skillset import Skillset
from app.models.user import User

SEED_PW = "Passw0rd!1"
FIVE = ["L1 novice", "L2 basic", "L3 competent", "L4 proficient", "L5 expert"]


@pytest.fixture()
def engine():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False},
                        poolclass=StaticPool, future=True)
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)


@pytest.fixture()
def Session(engine):
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


@pytest.fixture()
def db(Session):
    s = Session()
    try:
        yield s
    finally:
        s.close()


@pytest.fixture()
def api(Session):
    def _override():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.pop(get_db, None)


@pytest.fixture()
def make_user(db):
    def _make(email, role="USER"):
        u = User(email=email, password_hash=hash_password(SEED_PW), full_name="T",
                 role=role, status="ACTIVE")
        db.add(u)
        db.commit()
        db.refresh(u)
        return u

    return _make


def _token(api, email, password=SEED_PW):
    return api.post("/api/auth/login", json={"email": email, "password": password}).json()[
        "data"
    ]["accessToken"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_h(api, make_user):
    make_user("admin@example.com", role="ADMIN")
    return _auth(_token(api, "admin@example.com"))


@pytest.fixture()
def user_h(api, make_user):
    make_user("user@example.com", role="USER")
    return _auth(_token(api, "user@example.com"))


def _make_career(api, admin_h, name="Engineering"):
    return api.post("/api/skills/careers", json={"name": name}, headers=admin_h).json()["data"]["id"]


def _make_dept(api, admin_h, career_id, name="Frontend"):
    return api.post("/api/skills/departments", json={"name": name, "careerId": career_id},
                    headers=admin_h).json()["data"]["id"]


def _make_skillset(api, admin_h, dept_id, name="React"):
    return api.post(
        "/api/skills/skillsets",
        json={"name": name, "departmentId": dept_id, "levelDescriptions": FIVE},
        headers=admin_h,
    )


# ── SKL-01 career CRUD ───────────────────────────────────────────────────────
def test_career_crud(api, admin_h):
    r = api.post("/api/skills/careers", json={"name": "Engineering", "description": "d"}, headers=admin_h)
    assert r.status_code == 201
    cid = r.json()["data"]["id"]
    assert r.json()["data"]["status"] == "ACTIVE"
    assert api.patch(f"/api/skills/careers/{cid}", json={"name": "Eng"}, headers=admin_h).json()["data"]["name"] == "Eng"
    assert api.delete(f"/api/skills/careers/{cid}", headers=admin_h).status_code == 200


def test_career_name_unique(api, admin_h):
    api.post("/api/skills/careers", json={"name": "Engineering"}, headers=admin_h)
    dup = api.post("/api/skills/careers", json={"name": "engineering"}, headers=admin_h)
    assert dup.status_code == 409


def test_career_delete_blocked_with_departments(api, admin_h):
    cid = _make_career(api, admin_h)
    _make_dept(api, admin_h, cid)
    r = api.delete(f"/api/skills/careers/{cid}", headers=admin_h)
    assert r.status_code == 422
    assert "department" in r.json()["message"].lower()


# ── SKL-02 department CRUD ───────────────────────────────────────────────────
def test_department_crud_and_unique_within_career(api, admin_h):
    cid = _make_career(api, admin_h)
    d1 = _make_dept(api, admin_h, cid, "Frontend")
    assert d1
    dup = api.post("/api/skills/departments", json={"name": "frontend", "careerId": cid}, headers=admin_h)
    assert dup.status_code == 409
    # same name under a different career is allowed
    cid2 = _make_career(api, admin_h, "Design")
    ok = api.post("/api/skills/departments", json={"name": "Frontend", "careerId": cid2}, headers=admin_h)
    assert ok.status_code == 201


def test_department_delete_blocked_with_skillsets(api, admin_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    _make_skillset(api, admin_h, did)
    r = api.delete(f"/api/skills/departments/{did}", headers=admin_h)
    assert r.status_code == 422
    assert "skillset" in r.json()["message"].lower()


# ── SKL-03 skillset CRUD ─────────────────────────────────────────────────────
def test_skillset_crud(api, admin_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    r = _make_skillset(api, admin_h, did, "React")
    assert r.status_code == 201
    data = r.json()["data"]
    assert data["levelDescriptions"] == FIVE
    sid = data["id"]
    upd = api.patch(f"/api/skills/skillsets/{sid}", json={"name": "React.js"}, headers=admin_h)
    assert upd.json()["data"]["name"] == "React.js"
    assert api.delete(f"/api/skills/skillsets/{sid}", headers=admin_h).status_code == 200


def test_skillset_requires_exactly_five_descriptions(api, admin_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    bad = api.post(
        "/api/skills/skillsets",
        json={"name": "X", "departmentId": did, "levelDescriptions": ["only", "three", "here"]},
        headers=admin_h,
    )
    assert bad.status_code == 422


def test_skillset_unique_within_department(api, admin_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    _make_skillset(api, admin_h, did, "React")
    dup = _make_skillset(api, admin_h, did, "react")
    assert dup.status_code == 409


# ── tree ─────────────────────────────────────────────────────────────────────
def test_tree_shape(api, admin_h, user_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    _make_skillset(api, admin_h, did, "React")
    # read open to any authenticated user
    r = api.get("/api/skills/tree", headers=user_h)
    assert r.status_code == 200
    tree = r.json()["data"]
    assert tree[0]["name"] == "Engineering"
    assert tree[0]["departments"][0]["name"] == "Frontend"
    ss = tree[0]["departments"][0]["skillsets"][0]
    assert ss["name"] == "React"
    assert ss["levelDescriptions"] == FIVE
    # /taxonomy alias works too
    assert api.get("/api/skills/taxonomy", headers=user_h).status_code == 200


# ── RBAC ─────────────────────────────────────────────────────────────────────
def test_non_admin_write_forbidden_read_ok(api, user_h):
    assert api.post("/api/skills/careers", json={"name": "X"}, headers=user_h).status_code == 403
    assert api.get("/api/skills/careers", headers=user_h).status_code == 200


# ── SKL-04 import / export ───────────────────────────────────────────────────
def _xlsx_bytes(rows):
    wb = Workbook()
    ws = wb.active
    ws.append(["career_name", "department_name", "skillset_name", "description",
               "level_1", "level_2", "level_3", "level_4", "level_5"])
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_import_auto_creates_parents_and_reports(api, admin_h, db):
    content = _xlsx_bytes([
        ["Engineering", "Frontend", "React", "desc", *FIVE],
        ["Engineering", "Backend", "Python", "desc", *FIVE],
        ["", "Frontend", "BadRow", "desc", *FIVE],  # missing career -> error row
    ])
    r = api.post(
        "/api/skills/import",
        files={"file": ("t.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=admin_h,
    )
    assert r.status_code == 200
    summary = r.json()["data"]
    assert summary["created"] == 2
    assert len(summary["errors"]) == 1
    # parents auto-created
    assert db.query(Career).filter(Career.name == "Engineering").count() == 1
    assert db.query(Department).filter(Department.name == "Backend").count() == 1


def test_import_idempotent_no_dup_on_reimport(api, admin_h, db):
    content = _xlsx_bytes([["Engineering", "Frontend", "React", "desc", *FIVE]])
    files = {"file": ("t.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    first = api.post("/api/skills/import", files=files, headers=admin_h).json()["data"]
    assert first["created"] == 1
    # re-import the same file: updates, doesn't duplicate
    second = api.post(
        "/api/skills/import",
        files={"file": ("t.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=admin_h,
    ).json()["data"]
    assert second["created"] == 0
    assert second["updated"] == 1
    assert db.query(Skillset).filter(Skillset.name == "React").count() == 1


def test_export_round_trips(api, admin_h):
    cid = _make_career(api, admin_h)
    did = _make_dept(api, admin_h, cid)
    _make_skillset(api, admin_h, did, "React")
    r = api.get("/api/skills/export", headers=admin_h)
    assert r.status_code == 200
    assert "spreadsheet" in r.headers["content-type"]
    wb = load_workbook(io.BytesIO(r.content))
    ws = wb.active
    header = [c.value for c in ws[1]]
    assert header[:3] == ["career_name", "department_name", "skillset_name"]
    body = [[c.value for c in row] for row in ws.iter_rows(min_row=2)]
    react = next(rw for rw in body if rw[2] == "React")
    assert react[0] == "Engineering" and react[1] == "Frontend"
    assert react[4:9] == FIVE


def test_template_download(api, admin_h):
    r = api.get("/api/skills/template", headers=admin_h)
    assert r.status_code == 200
    wb = load_workbook(io.BytesIO(r.content))
    header = [c.value for c in wb.active[1]]
    assert header == ["career_name", "department_name", "skillset_name", "description",
                      "level_1", "level_2", "level_3", "level_4", "level_5"]


def test_import_requires_admin(api, user_h):
    content = _xlsx_bytes([["Engineering", "Frontend", "React", "desc", *FIVE]])
    r = api.post(
        "/api/skills/import",
        files={"file": ("t.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers=user_h,
    )
    assert r.status_code == 403
