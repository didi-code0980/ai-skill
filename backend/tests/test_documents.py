"""DOC Upskill tests (DOC-01..07) — pytest + httpx, offline SQLite.

Covers: library CRUD + manager-owns-only, PDF size limit, assign-user notifies,
team fan-out skips open assignments + counts, re-assign after completion creates a new
record, my-view ordering + deadlineState + summary, status forward-only (complete sets
completed_at, backward 422), team progress aggregation, reminder 48h cooldown + log.
"""
from datetime import date, timedelta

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
from app.models.career import Career
from app.models.department import Department
from app.models.document import Document
from app.models.document_assignment import DocumentAssignment
from app.models.skillset import Skillset
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.services import assignment_service as assignment_mod
from app.utils import storage

SEED_PW = "Passw0rd!1"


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


@pytest.fixture(autouse=True)
def _no_email(monkeypatch):
    # Don't hit SMTP during tests.
    monkeypatch.setattr(assignment_mod.EmailService, "send", lambda self, *a, **k: None)


@pytest.fixture()
def mk(db):
    def _make(email, role="USER", full_name=None):
        u = User(email=email, password_hash=hash_password(SEED_PW),
                 full_name=full_name or email.split("@")[0], role=role, status="ACTIVE")
        db.add(u)
        db.commit()
        db.refresh(u)
        return u

    return _make


def _tok(api, email):
    return api.post("/api/auth/login", json={"email": email, "password": SEED_PW}).json()["data"]["accessToken"]


def _h(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture()
def world(api, mk, db):
    car = Career(name="Eng")
    db.add(car)
    db.flush()
    dep = Department(name="FE", career_id=car.id)
    db.add(dep)
    db.flush()
    sk = Skillset(name="React", department_id=dep.id, level_descriptions={"1": "a", "2": "b", "3": "c", "4": "d", "5": "e"})
    db.add(sk)
    db.flush()
    admin = mk("admin@example.com", "ADMIN")
    mgr = mk("mgr@example.com", "MANAGER", "Boss")
    mgr2 = mk("mgr2@example.com", "MANAGER", "Boss2")
    u1 = mk("u1@example.com", "USER", "Alice")
    u2 = mk("u2@example.com", "USER", "Bob")
    team = Team(name="Platform", manager_id=mgr.id)
    db.add(team)
    db.flush()
    db.add(TeamMember(team_id=team.id, user_id=u1.id, join_date=date(2024, 1, 1)))
    db.add(TeamMember(team_id=team.id, user_id=u2.id, join_date=date(2024, 1, 1)))
    db.commit()
    return {
        "skill": sk, "team": team, "admin": admin, "mgr": mgr, "mgr2": mgr2, "u1": u1, "u2": u2,
        "admin_h": _h(_tok(api, "admin@example.com")),
        "mgr_h": _h(_tok(api, "mgr@example.com")),
        "mgr2_h": _h(_tok(api, "mgr2@example.com")),
        "u1_h": _h(_tok(api, "u1@example.com")),
        "u2_h": _h(_tok(api, "u2@example.com")),
    }


def _make_doc(api, h, world, title="Doc A", type="LINK"):
    return api.post("/api/documents", json={
        "title": title, "type": type, "url": "https://example.com",
        "skillsetTags": [world["skill"].id],
    }, headers=h)


# ── DOC-01 library CRUD ──────────────────────────────────────────────────────
def test_document_crud(api, world):
    r = _make_doc(api, world["mgr_h"], world)
    assert r.status_code == 201
    data = r.json()["data"]
    did = data["id"]
    assert data["type"] == "LINK"
    assert data["skillsetTags"][0]["id"] == world["skill"].id
    # list readable by any authenticated user
    assert api.get("/api/documents", headers=world["u1_h"]).status_code == 200
    # update
    up = api.patch(f"/api/documents/{did}", json={"title": "Doc A v2"}, headers=world["mgr_h"])
    assert up.json()["data"]["title"] == "Doc A v2"
    # delete (soft)
    assert api.delete(f"/api/documents/{did}", headers=world["mgr_h"]).status_code == 200
    # hidden from default list
    titles = [d["title"] for d in api.get("/api/documents", headers=world["u1_h"]).json()["data"]["items"]]
    assert "Doc A v2" not in titles


def test_document_requires_skillset_tag(api, world):
    bad = api.post("/api/documents", json={"title": "X", "type": "LINK", "url": "https://e.com", "skillsetTags": []},
                   headers=world["mgr_h"])
    assert bad.status_code == 422


def test_manager_edits_only_own_docs(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    # another manager cannot edit/delete it
    assert api.patch(f"/api/documents/{did}", json={"title": "hax"}, headers=world["mgr2_h"]).status_code == 403
    assert api.delete(f"/api/documents/{did}", headers=world["mgr2_h"]).status_code == 403
    # admin can
    assert api.patch(f"/api/documents/{did}", json={"title": "Doc A v3"}, headers=world["admin_h"]).status_code == 200


def test_user_cannot_create_doc(api, world):
    assert _make_doc(api, world["u1_h"], world).status_code == 403


def test_pdf_size_limit(api, world, monkeypatch):
    monkeypatch.setattr(storage, "put_object", lambda *a, **k: "key")
    big = b"0" * (20 * 1024 * 1024 + 1)
    r = api.post("/api/documents/upload", data={"title": "Big PDF", "skillsetTags": str(world["skill"].id)},
                 files={"file": ("big.pdf", big, "application/pdf")}, headers=world["mgr_h"])
    assert r.status_code == 400


# ── DOC-02 assign to user ────────────────────────────────────────────────────
def test_assign_to_user_notifies(api, world, db):
    from app.models.notification import Notification

    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    r = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    assert r.status_code == 201
    # in-app notification created
    n = db.query(Notification).filter_by(recipient_id=world["u1"].id, type="DOCUMENT_ASSIGNED").count()
    assert n == 1


def test_assign_duplicate_open_blocked(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    dup = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    assert dup.status_code == 409


# ── DOC-03 assign to team (fan-out) ──────────────────────────────────────────
def test_team_fanout_skips_open(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    # u1 already has it
    api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    r = api.post("/api/assignments/team", json={"documentId": did, "teamId": world["team"].id}, headers=world["mgr_h"])
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["assignedCount"] == 1  # only u2
    assert data["skippedCount"] == 1   # u1 skipped


def test_reassign_after_completion_creates_new(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    a = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    aid = a.json()["data"]["id"]
    # complete it
    api.patch(f"/api/assignments/{aid}/status", json={"status": "IN_PROGRESS"}, headers=world["u1_h"])
    api.patch(f"/api/assignments/{aid}/status", json={"status": "COMPLETED"}, headers=world["u1_h"])
    # re-assign now allowed (no open assignment)
    again = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id}, headers=world["mgr_h"])
    assert again.status_code == 201
    assert again.json()["data"]["id"] != aid


# ── DOC-04 my upskill ────────────────────────────────────────────────────────
def test_my_view_ordering_and_summary(api, world, db):
    d1 = _make_doc(api, world["mgr_h"], world, "Overdue").json()["data"]["id"]
    d2 = _make_doc(api, world["mgr_h"], world, "Soon").json()["data"]["id"]
    d3 = _make_doc(api, world["mgr_h"], world, "NoDeadline").json()["data"]["id"]
    today = date.today()
    api.post("/api/assignments", json={"documentId": d1, "userId": world["u1"].id,
                                       "deadline": str(today - timedelta(days=2))}, headers=world["mgr_h"])
    api.post("/api/assignments", json={"documentId": d2, "userId": world["u1"].id,
                                       "deadline": str(today + timedelta(days=2))}, headers=world["mgr_h"])
    api.post("/api/assignments", json={"documentId": d3, "userId": world["u1"].id}, headers=world["mgr_h"])
    mine = api.get("/api/assignments/me", headers=world["u1_h"]).json()["data"]
    pending_titles = [p["title"] for p in mine["pending"]]
    assert pending_titles == ["Overdue", "Soon", "NoDeadline"]  # overdue -> upcoming -> none
    states = {p["title"]: p["deadlineState"] for p in mine["pending"]}
    assert states["Overdue"] == "overdue"
    assert states["Soon"] == "due_soon"
    assert states["NoDeadline"] == "none"
    assert mine["summary"]["pending"] == 3
    assert mine["summary"]["overdue"] == 1


# ── DOC-05 status forward-only ───────────────────────────────────────────────
def test_status_forward_only(api, world, db):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    aid = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id},
                   headers=world["mgr_h"]).json()["data"]["id"]
    assert api.patch(f"/api/assignments/{aid}/status", json={"status": "IN_PROGRESS"}, headers=world["u1_h"]).status_code == 200
    done = api.patch(f"/api/assignments/{aid}/status", json={"status": "COMPLETED"}, headers=world["u1_h"])
    assert done.status_code == 200
    assert done.json()["data"]["completedAt"] is not None
    # backward -> 422
    back = api.patch(f"/api/assignments/{aid}/status", json={"status": "IN_PROGRESS"}, headers=world["u1_h"])
    assert back.status_code == 422


def test_status_only_owner(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    aid = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id},
                   headers=world["mgr_h"]).json()["data"]["id"]
    # u2 (not the assignee) cannot change it
    assert api.patch(f"/api/assignments/{aid}/status", json={"status": "IN_PROGRESS"}, headers=world["u2_h"]).status_code == 403


# ── DOC-06 team progress ─────────────────────────────────────────────────────
def test_team_progress_aggregation(api, world):
    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    api.post("/api/assignments/team", json={"documentId": did, "teamId": world["team"].id}, headers=world["mgr_h"])
    # u1 completes
    aid = [a for a in api.get("/api/assignments/me", headers=world["u1_h"]).json()["data"]["pending"]][0]["id"]
    api.patch(f"/api/assignments/{aid}/status", json={"status": "IN_PROGRESS"}, headers=world["u1_h"])
    api.patch(f"/api/assignments/{aid}/status", json={"status": "COMPLETED"}, headers=world["u1_h"])
    prog = api.get(f"/api/assignments/team/{world['team'].id}/progress", headers=world["mgr_h"])
    assert prog.status_code == 200
    data = prog.json()["data"]
    assert data["teamAvgPct"] == 50  # 1 of 2 completed
    rows = {m["userId"]: m for m in data["members"]}
    assert rows[world["u1"].id]["completed"] == 1
    assert rows[world["u2"].id]["completed"] == 0


def test_team_progress_scope_403(api, world):
    assert api.get(f"/api/assignments/team/{world['team'].id}/progress", headers=world["mgr2_h"]).status_code == 403


# ── DOC-07 reminder cooldown ─────────────────────────────────────────────────
def test_reminder_cooldown(api, world, db):
    from app.models.learning_reminder import LearningReminder

    did = _make_doc(api, world["mgr_h"], world).json()["data"]["id"]
    aid = api.post("/api/assignments", json={"documentId": did, "userId": world["u1"].id},
                   headers=world["mgr_h"]).json()["data"]["id"]
    first = api.post(f"/api/assignments/{aid}/remind", headers=world["mgr_h"])
    assert first.status_code == 200
    assert db.query(LearningReminder).filter_by(assignment_id=aid).count() == 1
    # 2nd within 48h -> 422 with nextAllowedAt
    second = api.post(f"/api/assignments/{aid}/remind", headers=world["mgr_h"])
    assert second.status_code == 422
    assert "nextAllowedAt" in second.json() or "next" in second.json().get("message", "").lower()
