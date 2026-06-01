"""CFG core tests (CFG-03 positions, CFG-04 rating scale, CFG-01 roles, CFG-02
permission matrix) — pytest + httpx TestClient, offline SQLite. All ADMIN-only.

Covers: position CRUD, rating-scale edit (must NOT touch assessment rows), roles read,
permission toggle flips + is read by the scope helper, and non-admin → 403.
"""
import pytest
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
from app.models.permission_config import PermissionConfig
from app.models.rating_scale import RatingScale
from app.models.skill_assessment import SkillAssessment
from app.models.user import User

SEED_PW = "Passw0rd!1"
RATING_FIVE = [
    {"level": 1, "label": "Beginner", "description": "d1"},
    {"level": 2, "label": "Basic", "description": "d2"},
    {"level": 3, "label": "Intermediate", "description": "d3"},
    {"level": 4, "label": "Advanced", "description": "d4"},
    {"level": 5, "label": "Expert", "description": "d5"},
]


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
def admin_token(api, make_user):
    make_user("admin@example.com", role="ADMIN")
    return _token(api, "admin@example.com")


# ── CFG-03 positions ─────────────────────────────────────────────────────────
def test_position_crud(api, admin_token):
    h = _auth(admin_token)
    # create
    r = api.post("/api/admin/config/positions",
                 json={"title": "Senior FE", "requiredSkills": [{"skillsetId": 1, "minLevel": 3}]},
                 headers=h)
    assert r.status_code == 201
    pos = r.json()["data"]
    pid = pos["id"]
    assert pos["title"] == "Senior FE"
    assert pos["skillCount"] == 1
    assert pos["code"] == f"POS-{pid:03d}"
    # list
    lst = api.get("/api/admin/config/positions", headers=h).json()["data"]
    assert any(p["id"] == pid for p in lst)
    # update (PUT)
    up = api.put(f"/api/admin/config/positions/{pid}",
                 json={"title": "Lead FE", "requiredSkills": []}, headers=h)
    assert up.status_code == 200
    assert up.json()["data"]["title"] == "Lead FE"
    assert up.json()["data"]["skillCount"] == 0
    # delete
    assert api.delete(f"/api/admin/config/positions/{pid}", headers=h).status_code == 200
    assert api.get(f"/api/admin/config/positions/{pid}", headers=h).status_code == 404


def test_position_requires_admin(api, make_user):
    make_user("user@example.com")
    h = _auth(_token(api, "user@example.com"))
    assert api.get("/api/admin/config/positions", headers=h).status_code == 403
    assert api.post("/api/admin/config/positions", json={"title": "X"}, headers=h).status_code == 403


def test_position_brief_alias_path(api, admin_token):
    # The brief uses /api/admin/positions; it should resolve to the same handler.
    h = _auth(admin_token)
    assert api.get("/api/admin/positions", headers=h).status_code == 200


# ── CFG-04 rating scale ──────────────────────────────────────────────────────
def test_rating_scale_get_and_edit(api, admin_token, db):
    h = _auth(admin_token)
    # seed the 5 rows
    for row in RATING_FIVE:
        db.add(RatingScale(**row))
    db.commit()
    got = api.get("/api/admin/config/rating-scale", headers=h).json()["data"]
    assert len(got) == 5
    assert got[0]["level"] == 1 and got[0]["label"] == "Beginner"
    # edit labels/descriptions (PUT replaces all 5)
    edited = [dict(r, label=r["label"] + "!", description="x") for r in RATING_FIVE]
    up = api.put("/api/admin/config/rating-scale", json={"levels": edited}, headers=h)
    assert up.status_code == 200
    out = up.json()["data"]
    assert out[0]["label"] == "Beginner!"


def test_rating_scale_edit_does_not_touch_assessments(api, admin_token, db, make_user):
    h = _auth(admin_token)
    user = make_user("owner@example.com")
    for row in RATING_FIVE:
        db.add(RatingScale(**row))
    db.add(SkillAssessment(user_id=user.id, skillset_id=1, self_score=3, manager_score=4))
    db.commit()
    edited = [dict(r, label="Renamed", description="changed") for r in RATING_FIVE]
    api.put("/api/admin/config/rating-scale", json={"levels": edited}, headers=h)
    db.expire_all()
    a = db.query(SkillAssessment).filter_by(user_id=user.id).one()
    # Scores are untouched — labels are display-only.
    assert a.self_score == 3 and a.manager_score == 4


# ── CFG-01 roles (read-only) ─────────────────────────────────────────────────
def test_roles_read_only(api, admin_token):
    h = _auth(admin_token)
    r = api.get("/api/admin/config/roles", headers=h)
    assert r.status_code == 200
    roles = r.json()["data"]
    names = {x["role"] for x in roles}
    assert names == {"ADMIN", "MANAGER", "USER"}


# ── CFG-02 permission matrix ─────────────────────────────────────────────────
def test_permission_matrix_get_and_toggle(api, admin_token, db):
    h = _auth(admin_token)
    db.add(PermissionConfig(role="MANAGER", feature="cross_team_read", enabled=False))
    db.commit()
    # GET returns matrix rows {feature, user, manager, admin}; ADMIN always true.
    matrix = api.get("/api/admin/config/permissions", headers=h).json()["data"]
    row = next(m for m in matrix if m["feature"] == "cross_team_read")
    assert row["manager"] is False
    assert row["admin"] is True
    # PUT toggles the flag on
    up = api.put("/api/admin/config/permissions",
                 json={"items": [{"feature": "cross_team_read", "role": "MANAGER", "enabled": True}]},
                 headers=h)
    assert up.status_code == 200
    # The scope helper now reads it as enabled.
    from app.core.permissions import has_permission

    assert has_permission(db, "MANAGER", "cross_team_read") is True


def test_permission_uniqueness_no_duplicate_rows(api, admin_token, db):
    h = _auth(admin_token)
    body = {"items": [{"feature": "export_team_data", "role": "MANAGER", "enabled": True}]}
    api.put("/api/admin/config/permissions", json=body, headers=h)
    api.put("/api/admin/config/permissions", json={"items": [{"feature": "export_team_data", "role": "MANAGER", "enabled": False}]}, headers=h)
    rows = db.query(PermissionConfig).filter_by(role="MANAGER", feature="export_team_data").all()
    assert len(rows) == 1  # (role, feature) uniqueness enforced in service
    assert rows[0].enabled is False


def test_permissions_requires_admin(api, make_user):
    make_user("user2@example.com")
    h = _auth(_token(api, "user2@example.com"))
    assert api.get("/api/admin/config/permissions", headers=h).status_code == 403
    assert api.get("/api/admin/config/roles", headers=h).status_code == 403
    assert api.get("/api/admin/config/rating-scale", headers=h).status_code == 403
