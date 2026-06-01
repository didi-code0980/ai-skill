"""Profile feature tests (AUT-06..10) — pytest + httpx TestClient, offline SQLite.

Covers: profile update (name/phone) + read-only fields rejected, settings persist
(+ language validation), avatar upload (type/size guards + old purge), assessment
history pagination, and the my-team public view (no teammate phone/email/manager score).
"""
from datetime import date, datetime, timedelta, timezone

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
from app.models.career import Career
from app.models.department import Department
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.utils import storage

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
    def _make(email="user@example.com", role="USER", full_name="Test User", phone=None):
        u = User(
            email=email,
            password_hash=hash_password(SEED_PW),
            full_name=full_name,
            phone=phone,
            role=role,
            status="ACTIVE",
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        return u

    return _make


def _token(api, email="user@example.com"):
    return api.post("/api/auth/login", json={"email": email, "password": SEED_PW}).json()["data"][
        "accessToken"
    ]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


# ── AUT-06 update profile ──────────────────────────────────────────────────────
def test_update_profile_name_and_phone(api, db, make_user):
    make_user()
    token = _token(api)
    r = api.put("/api/users/me", json={"fullName": "New Name", "phone": "0901234567"}, headers=_auth(token))
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["fullName"] == "New Name"
    assert data["phone"] == "0901234567"


def test_update_profile_rejects_readonly_fields(api, make_user):
    make_user()
    token = _token(api)
    # email/role/position/team are read-only — sending them is a 422 (extra=forbid).
    r = api.put("/api/users/me", json={"email": "hacker@example.com"}, headers=_auth(token))
    assert r.status_code == 422


def test_update_profile_requires_auth(api, make_user):
    make_user()
    assert api.put("/api/users/me", json={"fullName": "x"}).status_code == 401


# ── AUT-08 settings ────────────────────────────────────────────────────────────
def test_settings_persist(api, db, make_user):
    user = make_user()
    token = _token(api)
    r = api.patch(
        "/api/users/me/settings",
        json={"emailNotifications": False, "language": "en"},
        headers=_auth(token),
    )
    assert r.status_code == 200
    db.expire_all()
    refreshed = db.get(User, user.id)
    assert refreshed.email_notifications is False
    assert refreshed.language == "en"


def test_settings_invalid_language_rejected(api, make_user):
    make_user()
    token = _token(api)
    r = api.patch("/api/users/me/settings", json={"language": "fr"}, headers=_auth(token))
    assert r.status_code == 400


# ── AUT-07 avatar ──────────────────────────────────────────────────────────────
def test_avatar_upload_ok_and_purges_old(api, db, make_user, monkeypatch):
    make_user()
    token = _token(api)

    put_keys: list[str] = []
    deleted: list[str] = []
    monkeypatch.setattr(storage, "put_object", lambda key, data, content_type: put_keys.append(key) or key)
    monkeypatch.setattr(storage, "delete_object", lambda key: deleted.append(key))
    monkeypatch.setattr(storage, "public_url", lambda key: f"https://cdn.example/{key}")

    def _upload():
        return api.post(
            "/api/users/me/avatar",
            files={"file": ("a.png", b"\x89PNG\r\n\x1a\n" + b"0" * 100, "image/png")},
            headers=_auth(token),
        )

    # First upload sets the avatar; no prior object to purge.
    r1 = _upload()
    assert r1.status_code == 200
    assert r1.json()["data"]["avatarUrl"].startswith("https://cdn.example/avatars/")
    assert deleted == []
    first_key = put_keys[0]

    # Second upload replaces it and purges the first object by its key.
    r2 = _upload()
    assert r2.status_code == 200
    assert first_key in deleted


def test_avatar_rejects_bad_type(api, make_user, monkeypatch):
    make_user()
    token = _token(api)
    monkeypatch.setattr(storage, "put_object", lambda *a, **k: "x")
    r = api.post(
        "/api/users/me/avatar",
        files={"file": ("a.gif", b"GIF89a" + b"0" * 100, "image/gif")},
        headers=_auth(token),
    )
    assert r.status_code == 400


def test_avatar_rejects_too_large(api, make_user, monkeypatch):
    make_user()
    token = _token(api)
    monkeypatch.setattr(storage, "put_object", lambda *a, **k: "x")
    big = b"0" * (2 * 1024 * 1024 + 1)  # > 2 MB
    r = api.post(
        "/api/users/me/avatar",
        files={"file": ("a.png", big, "image/png")},
        headers=_auth(token),
    )
    assert r.status_code == 400


# ── AUT-09 assessment history ──────────────────────────────────────────────────
def _seed_taxonomy(db):
    career = Career(name="Engineering")
    db.add(career)
    db.flush()
    dept = Department(name="Frontend", career_id=career.id)
    db.add(dept)
    db.flush()
    skill = Skillset(
        name="React",
        department_id=dept.id,
        level_descriptions={"1": "a", "2": "b", "3": "c", "4": "d", "5": "e"},
    )
    db.add(skill)
    db.flush()
    return dept, skill


def test_assessment_history_paginated(api, db, make_user):
    user = make_user()
    dept, skill = _seed_taxonomy(db)
    db.add(
        SkillAssessment(
            user_id=user.id, skillset_id=skill.id, self_score=4, manager_score=5, manager_note="great"
        )
    )
    db.commit()
    token = _token(api)
    r = api.get("/api/users/me/assessments", headers=_auth(token))
    assert r.status_code == 200
    page = r.json()["data"]
    assert page["totalElements"] == 1
    row = page["items"][0]
    assert row["skill"] == "React"
    assert row["department"] == "Frontend"
    assert row["selfScore"] == 4
    assert row["managerScore"] == 5
    assert row["score"] == 5  # manager precedence
    assert row["scoreSource"] == "MANAGER"


def test_assessment_history_empty(api, make_user):
    make_user()
    token = _token(api)
    r = api.get("/api/users/me/assessments", headers=_auth(token))
    assert r.status_code == 200
    assert r.json()["data"]["totalElements"] == 0


# ── AUT-10 my team (public view) ───────────────────────────────────────────────
def test_my_team_public_view_hides_private_fields(api, db, make_user):
    manager = make_user(email="mgr@example.com", role="MANAGER", full_name="Boss Person")
    me = make_user(email="user@example.com", full_name="Minh Tuan")
    mate = make_user(email="mate@example.com", full_name="Thu Hien", phone="0900000000")
    team = Team(name="Platform Eng", manager_id=manager.id)
    db.add(team)
    db.flush()
    for u in (manager, me, mate):
        db.add(TeamMember(team_id=team.id, user_id=u.id, join_date=date(2024, 1, 1)))
    dept, skill = _seed_taxonomy(db)
    db.add(SkillAssessment(user_id=mate.id, skillset_id=skill.id, self_score=5, manager_score=2))
    db.commit()

    token = _token(api)
    r = api.get("/api/users/me/team", headers=_auth(token))
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["team"]["name"] == "Platform Eng"
    assert data["team"]["managerName"] == "Boss Person"
    mate_card = next(m for m in data["members"] if m["name"] == "Thu Hien")
    # Privacy boundary: no phone, no email, no manager score leaked.
    assert "phone" not in mate_card
    assert "email" not in mate_card
    skills_blob = str(mate_card.get("topSkills", []))
    assert "2" not in skills_blob or "managerScore" not in skills_blob
    # Public skill chip uses the SELF score (5), not the manager score (2).
    assert mate_card["topSkills"][0]["score"] == 5


def test_my_team_empty_when_no_team(api, make_user):
    make_user()
    token = _token(api)
    r = api.get("/api/users/me/team", headers=_auth(token))
    assert r.status_code == 200
    assert r.json()["data"]["team"] is None
    assert r.json()["data"]["members"] == []
