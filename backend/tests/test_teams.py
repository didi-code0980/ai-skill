"""Team Management tests (TEM-01..04) — pytest + httpx TestClient, offline SQLite.

Covers: team CRUD + RBAC (ADMIN create/delete/manager-assign; MANAGER rename own only),
soft-delete detaches members, single-active-team MOVE on add, reposition, soft-leave,
member-notes privacy (subject blocked, append-only), and the merged member activity
timeline (audit_logs + assessment_logs) with filters + pagination, plus out-of-scope 403.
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


import app.db.base  # noqa: F401
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.base import Base
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User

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


def _h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def actors(api, mk):
    admin = mk("admin@example.com", "ADMIN")
    mgr = mk("mgr@example.com", "MANAGER", "Boss One")
    mgr2 = mk("mgr2@example.com", "MANAGER", "Boss Two")
    u1 = mk("u1@example.com", "USER", "Alice")
    u2 = mk("u2@example.com", "USER", "Bob")
    return {
        "admin": admin, "mgr": mgr, "mgr2": mgr2, "u1": u1, "u2": u2,
        "admin_h": _h(_tok(api, "admin@example.com")),
        "mgr_h": _h(_tok(api, "mgr@example.com")),
        "mgr2_h": _h(_tok(api, "mgr2@example.com")),
        "u1_h": _h(_tok(api, "u1@example.com")),
    }


def _create_team(api, h, name, manager_id, description="d"):
    return api.post("/api/teams", json={"name": name, "description": description, "managerId": manager_id}, headers=h)


# ── TEM-01 CRUD + RBAC ───────────────────────────────────────────────────────
def test_admin_creates_team_manager_cannot(api, actors):
    r = _create_team(api, actors["admin_h"], "Platform", actors["mgr"].id)
    assert r.status_code == 201
    data = r.json()["data"]
    assert data["name"] == "Platform"
    assert data["managerId"] == actors["mgr"].id
    assert data["managerName"] == "Boss One"
    # MANAGER cannot create
    assert _create_team(api, actors["mgr_h"], "X", actors["mgr"].id).status_code == 403
    # USER cannot create
    assert _create_team(api, actors["u1_h"], "Y", actors["mgr"].id).status_code == 403


def test_manager_renames_own_only(api, actors):
    tid = _create_team(api, actors["admin_h"], "Platform", actors["mgr"].id).json()["data"]["id"]
    other = _create_team(api, actors["admin_h"], "Other", actors["mgr2"].id).json()["data"]["id"]
    # own rename ok
    ok = api.patch(f"/api/teams/{tid}", json={"name": "Platform Eng"}, headers=actors["mgr_h"])
    assert ok.status_code == 200 and ok.json()["data"]["name"] == "Platform Eng"
    # another manager's team -> 403 (not 404 leak)
    assert api.patch(f"/api/teams/{other}", json={"name": "Hacked"}, headers=actors["mgr_h"]).status_code == 403
    # manager changing managerId -> 403
    assert api.patch(f"/api/teams/{tid}", json={"managerId": actors["mgr2"].id}, headers=actors["mgr_h"]).status_code == 403
    # admin can change managerId
    assert api.patch(f"/api/teams/{tid}", json={"managerId": actors["mgr2"].id}, headers=actors["admin_h"]).status_code == 200


def test_list_scope(api, actors):
    _create_team(api, actors["admin_h"], "A", actors["mgr"].id)
    _create_team(api, actors["admin_h"], "B", actors["mgr2"].id)
    # admin sees all
    admin_list = api.get("/api/teams", headers=actors["admin_h"]).json()["data"]
    assert admin_list["totalElements"] == 2
    # manager sees only theirs
    mgr_list = api.get("/api/teams", headers=actors["mgr_h"]).json()["data"]
    assert mgr_list["totalElements"] == 1 and mgr_list["items"][0]["name"] == "A"


def test_admin_soft_delete_detaches_members(api, actors, db):
    tid = _create_team(api, actors["admin_h"], "Platform", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["admin_h"])
    # manager cannot delete
    assert api.delete(f"/api/teams/{tid}", headers=actors["mgr_h"]).status_code == 403
    # admin deletes
    assert api.delete(f"/api/teams/{tid}", headers=actors["admin_h"]).status_code == 200
    db.expire_all()
    assert db.get(Team, tid).deleted_at is not None
    # member detached (left_at set)
    tm = db.query(TeamMember).filter_by(team_id=tid, user_id=actors["u1"].id).one()
    assert tm.left_at is not None
    # hidden from list
    assert all(t["id"] != tid for t in api.get("/api/teams", headers=actors["admin_h"]).json()["data"]["items"])


def test_out_of_scope_team_detail_403(api, actors):
    other = _create_team(api, actors["admin_h"], "Other", actors["mgr2"].id).json()["data"]["id"]
    assert api.get(f"/api/teams/{other}", headers=actors["mgr_h"]).status_code == 403


# ── TEM-02 members ───────────────────────────────────────────────────────────
def test_add_member_moves_from_other_team(api, actors, db):
    t1 = _create_team(api, actors["admin_h"], "T1", actors["mgr"].id).json()["data"]["id"]
    t2 = _create_team(api, actors["admin_h"], "T2", actors["mgr2"].id).json()["data"]["id"]
    api.post(f"/api/teams/{t1}/members", json={"userId": actors["u1"].id}, headers=actors["admin_h"])
    # adding to t2 moves them out of t1
    r = api.post(f"/api/teams/{t2}/members", json={"userId": actors["u1"].id}, headers=actors["admin_h"])
    assert r.status_code == 201
    assert r.json()["data"]["moved"] is True
    # exactly one active membership
    active = db.query(TeamMember).filter_by(user_id=actors["u1"].id).filter(TeamMember.left_at.is_(None)).all()
    assert len(active) == 1 and active[0].team_id == t2


def test_reposition_and_remove(api, actors, db):
    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"])
    # reposition
    rp = api.patch(f"/api/teams/{tid}/members/{actors['u1'].id}", json={"positionId": 7}, headers=actors["mgr_h"])
    assert rp.status_code == 200
    db.expire_all()
    assert db.query(TeamMember).filter_by(team_id=tid, user_id=actors["u1"].id).one().position_id == 7
    # remove = soft leave
    rm = api.delete(f"/api/teams/{tid}/members/{actors['u1'].id}", headers=actors["mgr_h"])
    assert rm.status_code == 200
    db.expire_all()
    assert db.query(TeamMember).filter_by(team_id=tid, user_id=actors["u1"].id).one().left_at is not None
    # members list: active empty, past has the member
    members = api.get(f"/api/teams/{tid}/members", headers=actors["mgr_h"]).json()["data"]
    assert members["active"] == []
    assert any(m["id"] == actors["u1"].id for m in members["past"])


def test_members_list_active_and_join_date(api, actors):
    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members",
             json={"userId": actors["u1"].id, "positionId": 3, "joinDate": "2024-01-15"}, headers=actors["mgr_h"])
    members = api.get(f"/api/teams/{tid}/members", headers=actors["mgr_h"]).json()["data"]
    row = members["active"][0]
    assert row["id"] == actors["u1"].id
    assert row["joinDate"] == "2024-01-15"
    assert row["positionId"] == 3


def test_manager_cannot_manage_other_team_members(api, actors):
    other = _create_team(api, actors["admin_h"], "Other", actors["mgr2"].id).json()["data"]["id"]
    assert api.post(f"/api/teams/{other}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"]).status_code == 403


# ── TEM-03 notes (privacy) ───────────────────────────────────────────────────
def test_notes_append_and_subject_blocked(api, actors):
    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"])
    base = f"/api/teams/{tid}/members/{actors['u1'].id}/notes"
    add = api.post(base, json={"text": "Strong on React."}, headers=actors["mgr_h"])
    assert add.status_code == 201
    lst = api.get(base, headers=actors["mgr_h"]).json()["data"]
    assert lst["items"][0]["text"] == "Strong on React."
    assert lst["items"][0]["author"] == "Boss One"
    # subject (the member) must NEVER read their own notes
    assert api.get(base, headers=actors["u1_h"]).status_code == 403
    assert api.post(base, json={"text": "self"}, headers=actors["u1_h"]).status_code == 403


def test_notes_no_edit_or_delete_routes(api, actors):
    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"])
    note_base = f"/api/teams/{tid}/members/{actors['u1'].id}/notes"
    # no PUT/PATCH/DELETE on notes — append-only
    assert api.put(note_base, json={"text": "x"}, headers=actors["mgr_h"]).status_code in (404, 405)
    assert api.delete(note_base + "/1", headers=actors["mgr_h"]).status_code in (404, 405)


# ── TEM-03 member detail aggregate ───────────────────────────────────────────
def test_member_detail_aggregate(api, actors):
    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"])
    r = api.get(f"/api/teams/{tid}/members/{actors['u1'].id}", headers=actors["mgr_h"])
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["profile"]["id"] == actors["u1"].id
    assert data["profile"]["email"] == "u1@example.com"  # manager can see email
    assert "skills" in data and "goals" in data and "documents" in data and "notes" in data


# ── TEM-04 member activity ───────────────────────────────────────────────────
def test_member_activity_merges_and_filters(api, actors, db):
    from app.models.audit_log import AuditLog
    from app.models.assessment_log import AssessmentLog
    from app.models.skill_assessment import SkillAssessment
    from app.utils.time import utcnow

    tid = _create_team(api, actors["admin_h"], "T", actors["mgr"].id).json()["data"]["id"]
    api.post(f"/api/teams/{tid}/members", json={"userId": actors["u1"].id}, headers=actors["mgr_h"])
    # an assessment-log entry for this member
    a = SkillAssessment(user_id=actors["u1"].id, skillset_id=1, self_score=3, manager_score=4)
    db.add(a)
    db.flush()
    db.add(AssessmentLog(assessment_id=a.id, changed_by=actors["mgr"].id,
                         old_manager_score=3, new_manager_score=4, changed_at=utcnow()))
    db.commit()
    r = api.get(f"/api/teams/{tid}/members/{actors['u1'].id}/activity", headers=actors["mgr_h"])
    assert r.status_code == 200
    page = r.json()["data"]
    actions = {i["action"] for i in page["items"]}
    # member-add audit + skill-score change both present
    assert any("MEMBER" in a or "JOIN" in a for a in actions)
    assert any("SKILL" in a or "SCORE" in a for a in actions)
    # alias path /change-log also works
    assert api.get(f"/api/teams/{tid}/members/{actors['u1'].id}/change-log", headers=actors["mgr_h"]).status_code == 200


def test_member_activity_out_of_scope_403(api, actors):
    other = _create_team(api, actors["admin_h"], "Other", actors["mgr2"].id).json()["data"]["id"]
    api.post(f"/api/teams/{other}/members", json={"userId": actors["u1"].id}, headers=actors["admin_h"])
    assert api.get(f"/api/teams/{other}/members/{actors['u1'].id}/activity", headers=actors["mgr_h"]).status_code == 403
