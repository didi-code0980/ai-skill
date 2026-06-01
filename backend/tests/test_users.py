"""User Management tests (USM-01..05) — pytest + httpx TestClient, offline SQLite.

Covers: list + search/filter/pagination, create (temp pw + force change + dup-email
reject + ACCOUNT_CREATED email), detail, activity log (from audit_logs, sensitive
masking), lock (revokes tokens → instant sign-out), unlock, soft-delete (hidden from
list, history kept), self-lock/self-delete blocked, and non-admin → 403.
"""
from datetime import date

import pytest
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient


@compiles(BigInteger, "sqlite")
def _bigint_as_integer(element, compiler, **kw):  # noqa: ANN001, D401
    return "INTEGER"


import app.db.base  # noqa: F401  (imports every model -> full metadata)
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.base import Base
from app.models.position import Position
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.services import user_service as user_service_mod

SEED_PW = "Passw0rd!1"


@pytest.fixture()
def engine():
    eng = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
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
    def _make(email, role="USER", full_name="Test User", status="ACTIVE"):
        u = User(
            email=email,
            password_hash=hash_password(SEED_PW),
            full_name=full_name,
            role=role,
            status=status,
        )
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
def admin(make_user):
    return make_user("admin@example.com", role="ADMIN", full_name="Admin Boss")


@pytest.fixture()
def admin_token(api, admin):
    return _token(api, "admin@example.com")


# ── USM-01 list ────────────────────────────────────────────────────────────────
def test_list_requires_admin(api, make_user):
    make_user("user@example.com")
    token = _token(api, "user@example.com")
    assert api.get("/api/users", headers=_auth(token)).status_code == 403


def test_list_unauth_401(api):
    assert api.get("/api/users").status_code == 401


def test_list_paginated_and_filtered(api, admin, admin_token, make_user):
    make_user("alice@example.com", full_name="Alice Smith")
    make_user("bob@example.com", full_name="Bob Jones")
    make_user("carol@example.com", full_name="Carol White", status="LOCKED")
    # default page lists active (admin + 3 created = 4)
    r = api.get("/api/users", headers=_auth(admin_token))
    assert r.status_code == 200
    page = r.json()["data"]
    assert page["page"] == 1 and page["size"] == 20
    assert page["totalElements"] == 4
    # keyword search by name
    r2 = api.get("/api/users?keyword=alice", headers=_auth(admin_token))
    items = r2.json()["data"]["items"]
    assert len(items) == 1 and items[0]["email"] == "alice@example.com"
    # status filter
    r3 = api.get("/api/users?status=LOCKED", headers=_auth(admin_token))
    locked = r3.json()["data"]["items"]
    assert [u["email"] for u in locked] == ["carol@example.com"]
    # pagination
    r4 = api.get("/api/users?page=1&size=2", headers=_auth(admin_token))
    p = r4.json()["data"]
    assert len(p["items"]) == 2 and p["totalPages"] == 2


# ── USM-05 create ──────────────────────────────────────────────────────────────
def test_create_user_temp_password_and_force_change(api, admin, admin_token, db, monkeypatch):
    sent: list[tuple] = []

    def _capture(self, trigger_event, recipient_email, variables):
        sent.append((str(trigger_event), recipient_email, variables))

    monkeypatch.setattr(user_service_mod.EmailService, "send", _capture)

    r = api.post(
        "/api/users",
        json={"email": "new@example.com", "role": "USER", "fullName": "New Person"},
        headers=_auth(admin_token),
    )
    assert r.status_code == 201
    data = r.json()["data"]
    assert data["email"] == "new@example.com"
    assert data["mustChangePassword"] is True
    assert data["status"] == "ACTIVE"
    # temp password is NEVER returned in the response body
    assert "password" not in str(data).lower() or "passwordHash" not in data
    assert "tempPassword" not in data
    # ACCOUNT_CREATED email scheduled with the generated password
    assert sent and sent[0][0] == "ACCOUNT_CREATED"
    assert sent[0][1] == "new@example.com"
    assert sent[0][2].get("temp_password")


def test_create_duplicate_email_rejected(api, admin, admin_token, make_user):
    make_user("dupe@example.com")
    r = api.post(
        "/api/users",
        json={"email": "dupe@example.com", "role": "USER", "fullName": "Dupe"},
        headers=_auth(admin_token),
    )
    assert r.status_code == 409


def test_create_requires_admin(api, make_user):
    make_user("user@example.com")
    token = _token(api, "user@example.com")
    r = api.post(
        "/api/users",
        json={"email": "x@example.com", "role": "USER", "fullName": "X"},
        headers=_auth(token),
    )
    assert r.status_code == 403


# ── USM-01 detail ──────────────────────────────────────────────────────────────
def test_get_user_detail(api, admin, admin_token, make_user, db):
    u = make_user("detail@example.com", full_name="Detail User")
    pos = Position(name="Senior Dev", required_skills=[])
    db.add(pos)
    db.flush()
    u.position_id = pos.id
    db.commit()
    r = api.get(f"/api/users/{u.id}", headers=_auth(admin_token))
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["email"] == "detail@example.com"
    assert data["position"] == "Senior Dev"
    assert data["code"] == f"USR-{u.id:03d}"


def test_get_user_not_found(api, admin, admin_token):
    assert api.get("/api/users/999999", headers=_auth(admin_token)).status_code == 404


# ── USM-03 lock / unlock ───────────────────────────────────────────────────────
def test_lock_revokes_tokens(api, admin, admin_token, make_user):
    u = make_user("victim@example.com")
    # user logs in, gets a refresh token
    refresh = api.post(
        "/api/auth/login", json={"email": "victim@example.com", "password": SEED_PW}
    ).json()["data"]["refreshToken"]
    # admin locks
    r = api.post(f"/api/users/{u.id}/lock", headers=_auth(admin_token))
    assert r.status_code == 200
    assert r.json()["data"]["status"] == "LOCKED"
    # the user's refresh token no longer works (instant sign-out)
    assert api.post("/api/auth/refresh", json={"refreshToken": refresh}).status_code == 401


def test_unlock_restores(api, admin, admin_token, make_user):
    u = make_user("locked@example.com", status="LOCKED")
    r = api.post(f"/api/users/{u.id}/unlock", headers=_auth(admin_token))
    assert r.status_code == 200
    assert r.json()["data"]["status"] == "ACTIVE"
    # can log in again
    assert (
        api.post("/api/auth/login", json={"email": "locked@example.com", "password": SEED_PW}).status_code
        == 200
    )


def test_status_endpoint_lock_unlock_delete(api, admin, admin_token, make_user):
    u = make_user("status@example.com")
    base = f"/api/admin/users/{u.id}/status"
    assert api.patch(base, json={"action": "LOCK"}, headers=_auth(admin_token)).json()["data"]["status"] == "LOCKED"
    assert api.patch(base, json={"action": "UNLOCK"}, headers=_auth(admin_token)).json()["data"]["status"] == "ACTIVE"
    assert api.patch(base, json={"action": "DELETE"}, headers=_auth(admin_token)).json()["data"]["status"] == "DELETED"


def test_cannot_lock_self(api, admin, admin_token):
    r = api.post(f"/api/users/{admin.id}/lock", headers=_auth(admin_token))
    assert r.status_code == 403


# ── USM-04 soft delete ─────────────────────────────────────────────────────────
def test_soft_delete_hides_from_list_keeps_history(api, admin, admin_token, make_user, db):
    u = make_user("gone@example.com")
    # give them an audit row first (a login)
    api.post("/api/auth/login", json={"email": "gone@example.com", "password": SEED_PW})
    r = api.delete(f"/api/users/{u.id}", headers=_auth(admin_token))
    assert r.status_code == 200
    db.expire_all()
    refreshed = db.get(User, u.id)
    assert refreshed.status == "DELETED" and refreshed.deleted_at is not None
    # hidden from the default list
    emails = [x["email"] for x in api.get("/api/users", headers=_auth(admin_token)).json()["data"]["items"]]
    assert "gone@example.com" not in emails
    # visible via the DELETED filter
    deleted_emails = [
        x["email"] for x in api.get("/api/users?status=DELETED", headers=_auth(admin_token)).json()["data"]["items"]
    ]
    assert "gone@example.com" in deleted_emails
    # history preserved (their login audit row is still queryable)
    act = api.get(f"/api/users/{u.id}/activity", headers=_auth(admin_token))
    assert act.status_code == 200
    assert act.json()["data"]["totalElements"] >= 1


def test_cannot_delete_self(api, admin, admin_token):
    r = api.delete(f"/api/users/{admin.id}", headers=_auth(admin_token))
    assert r.status_code == 403


# ── USM-02 activity log ────────────────────────────────────────────────────────
def test_activity_log_masks_sensitive_and_paginates(api, admin, admin_token, make_user, db):
    from app.models.audit_log import AuditLog

    u = make_user("act@example.com")
    db.add(
        AuditLog(
            actor_id=u.id,
            action="PROFILE_UPDATED",
            entity_type="user",
            entity_id=u.id,
            old_data={"fullName": "Old", "password_hash": "secret-hash"},
            new_data={"fullName": "New"},
            ip_address="10.0.0.1",
            user_agent="pytest",
        )
    )
    db.commit()
    r = api.get(f"/api/users/{u.id}/activity", headers=_auth(admin_token))
    assert r.status_code == 200
    items = r.json()["data"]["items"]
    row = next(i for i in items if i["action"] == "PROFILE_UPDATED")
    assert row["ipAddress"] == "10.0.0.1"
    # sensitive fields masked in the diff
    assert row["oldData"]["password_hash"] == "******"
    assert row["oldData"]["fullName"] == "Old"


def test_activity_requires_admin(api, make_user):
    u = make_user("u2@example.com")
    token = _token(api, "u2@example.com")
    assert api.get(f"/api/users/{u.id}/activity", headers=_auth(token)).status_code == 403
