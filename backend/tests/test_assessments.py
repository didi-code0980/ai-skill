"""SKL Assessments & Goals tests (SKL-05..10) — pytest + httpx, offline SQLite.

Covers: self upsert + history log + manager_score not writable here, revisit pre-load,
team matrix needs-re-review flag, manager review + scope 403, history diff, export scope,
goal target<=current blocked, edit-only-while-in-progress, complete auto-updates assessment,
suggest+accept/reject flow, 7-day anti-nag re-suggest block, precedence scoreSource.
"""
import io
from datetime import date

import pytest
from openpyxl import load_workbook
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
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User

SEED_PW = "Passw0rd!1"
FIVE = {"1": "a", "2": "b", "3": "c", "4": "d", "5": "e"}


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


def _h(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture()
def taxonomy(db):
    c = Career(name="Engineering")
    db.add(c)
    db.flush()
    d = Department(name="Frontend", career_id=c.id)
    db.add(d)
    db.flush()
    s1 = Skillset(name="React", department_id=d.id, level_descriptions=FIVE)
    s2 = Skillset(name="TypeScript", department_id=d.id, level_descriptions=FIVE)
    db.add_all([s1, s2])
    db.commit()
    return {"career": c, "dept": d, "react": s1, "ts": s2}


@pytest.fixture()
def world(api, mk, db, taxonomy):
    admin = mk("admin@example.com", "ADMIN")
    mgr = mk("mgr@example.com", "MANAGER", "Boss")
    mgr2 = mk("mgr2@example.com", "MANAGER", "Boss2")
    u1 = mk("u1@example.com", "USER", "Alice")
    u2 = mk("u2@example.com", "USER", "Bob")  # on another team
    team = Team(name="Platform", manager_id=mgr.id)
    team2 = Team(name="Other", manager_id=mgr2.id)
    db.add_all([team, team2])
    db.flush()
    db.add(TeamMember(team_id=team.id, user_id=u1.id, join_date=date(2024, 1, 1)))
    db.add(TeamMember(team_id=team2.id, user_id=u2.id, join_date=date(2024, 1, 1)))
    db.commit()
    return {
        "taxonomy": taxonomy, "team": team, "team2": team2,
        "admin": admin, "mgr": mgr, "mgr2": mgr2, "u1": u1, "u2": u2,
        "admin_h": _h(_tok(api, "admin@example.com")),
        "mgr_h": _h(_tok(api, "mgr@example.com")),
        "mgr2_h": _h(_tok(api, "mgr2@example.com")),
        "u1_h": _h(_tok(api, "u1@example.com")),
        "u2_h": _h(_tok(api, "u2@example.com")),
    }


# ── SKL-05 self-assessment ───────────────────────────────────────────────────
def test_self_upsert_and_history_log(api, world):
    sid = world["taxonomy"]["react"].id
    r = api.put(f"/api/assessments/me/{sid}", json={"selfScore": 3, "selfNote": "ok"}, headers=world["u1_h"])
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["selfScore"] == 3
    assert data["managerScore"] is None
    assert data["score"] == 3 and data["scoreSource"] == "SELF"
    # save again -> upsert (one row) + a history entry
    r2 = api.put(f"/api/assessments/me/{sid}", json={"selfScore": 4}, headers=world["u1_h"])
    assert r2.json()["data"]["selfScore"] == 4
    mine = api.get("/api/assessments/me", headers=world["u1_h"]).json()["data"]
    react_rows = [x for x in mine if x["skillsetId"] == sid]
    assert len(react_rows) == 1  # one current row per skillset
    assert react_rows[0]["levelDescription"]  # level description surfaced
    hist = api.get(f"/api/assessments/{world['u1'].id}/{sid}/history", headers=world["u1_h"]).json()["data"]
    assert len(hist) >= 1


def test_self_cannot_write_manager_score(api, world):
    sid = world["taxonomy"]["react"].id
    # extra field ignored / rejected — managerScore never set via self endpoint
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 3, "managerScore": 5}, headers=world["u1_h"])
    mine = api.get("/api/assessments/me", headers=world["u1_h"]).json()["data"]
    row = next(x for x in mine if x["skillsetId"] == sid)
    assert row["managerScore"] is None


def test_self_revisit_preloads(api, world):
    sid = world["taxonomy"]["react"].id
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 2, "selfNote": "first"}, headers=world["u1_h"])
    mine = api.get("/api/assessments/me", headers=world["u1_h"]).json()["data"]
    row = next(x for x in mine if x["skillsetId"] == sid)
    assert row["selfScore"] == 2 and row["selfNote"] == "first"


# ── SKL-06 manager review ────────────────────────────────────────────────────
def test_manager_review_logs_and_scope(api, world):
    sid = world["taxonomy"]["react"].id
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 3}, headers=world["u1_h"])
    # manager of u1's team can review
    rv = api.put(f"/api/assessments/{world['u1'].id}/{sid}/review",
                 json={"managerScore": 4, "managerNote": "great"}, headers=world["mgr_h"])
    assert rv.status_code == 200
    data = rv.json()["data"]
    assert data["managerScore"] == 4
    assert data["score"] == 4 and data["scoreSource"] == "MANAGER"  # precedence
    # off-team manager -> 403
    off = api.put(f"/api/assessments/{world['u1'].id}/{sid}/review",
                  json={"managerScore": 5}, headers=world["mgr2_h"])
    assert off.status_code == 403


def test_team_matrix_needs_rereview(api, world):
    sid = world["taxonomy"]["react"].id
    tid = world["team"].id
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 3}, headers=world["u1_h"])
    api.put(f"/api/assessments/{world['u1'].id}/{sid}/review", json={"managerScore": 3}, headers=world["mgr_h"])
    # matrix: not flagged yet
    m = api.get(f"/api/assessments/team/{tid}/matrix", headers=world["mgr_h"])
    assert m.status_code == 200
    matrix = m.json()["data"]
    assert any(mm["userId"] == world["u1"].id for mm in matrix["members"])
    # user changes self after the review -> needs re-review
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 5}, headers=world["u1_h"])
    matrix2 = api.get(f"/api/assessments/team/{tid}/matrix", headers=world["mgr_h"]).json()["data"]
    member = next(mm for mm in matrix2["members"] if mm["userId"] == world["u1"].id)
    cell = member["cells"][str(sid)] if str(sid) in member["cells"] else member["cells"][sid]
    assert cell["needsReview"] is True


def test_matrix_scope_403(api, world):
    assert api.get(f"/api/assessments/team/{world['team'].id}/matrix", headers=world["mgr2_h"]).status_code == 403


# ── SKL-08 export ────────────────────────────────────────────────────────────
def test_export_scope(api, world):
    sid = world["taxonomy"]["react"].id
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 3}, headers=world["u1_h"])
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 4}, headers=world["u2_h"])
    # user exports own only
    r = api.get("/api/assessments/export", headers=world["u1_h"])
    assert r.status_code == 200 and "spreadsheet" in r.headers["content-type"]
    wb = load_workbook(io.BytesIO(r.content))
    names = {row[0].value for row in wb.active.iter_rows(min_row=2)}
    assert names == {"Alice"}  # only own row
    # admin exports all
    radm = api.get("/api/assessments/export", headers=world["admin_h"])
    wb2 = load_workbook(io.BytesIO(radm.content))
    names2 = {row[0].value for row in wb2.active.iter_rows(min_row=2)}
    assert {"Alice", "Bob"} <= names2


# ── SKL-09 goals ─────────────────────────────────────────────────────────────
def test_goal_target_must_exceed_current(api, world):
    sid = world["taxonomy"]["react"].id
    api.put(f"/api/assessments/me/{sid}", json={"selfScore": 4}, headers=world["u1_h"])
    bad = api.post("/api/goals/me", json={"skillsetId": sid, "targetLevel": 3}, headers=world["u1_h"])
    assert bad.status_code == 422
    ok = api.post("/api/goals/me", json={"skillsetId": sid, "targetLevel": 5}, headers=world["u1_h"])
    assert ok.status_code == 201
    assert ok.json()["data"]["currentLevel"] == 4


def test_goal_edit_only_while_in_progress(api, world):
    sid = world["taxonomy"]["ts"].id
    gid = api.post("/api/goals/me", json={"skillsetId": sid, "targetLevel": 3}, headers=world["u1_h"]).json()["data"]["id"]
    assert api.patch(f"/api/goals/me/{gid}", json={"note": "x", "targetLevel": 4}, headers=world["u1_h"]).status_code == 200
    api.post(f"/api/goals/me/{gid}/complete", headers=world["u1_h"])
    # completed -> read-only
    assert api.patch(f"/api/goals/me/{gid}", json={"note": "y"}, headers=world["u1_h"]).status_code == 422


def test_goal_complete_updates_assessment(api, world):
    sid = world["taxonomy"]["ts"].id
    gid = api.post("/api/goals/me", json={"skillsetId": sid, "targetLevel": 4}, headers=world["u1_h"]).json()["data"]["id"]
    api.post(f"/api/goals/me/{gid}/complete", headers=world["u1_h"])
    mine = api.get("/api/assessments/me", headers=world["u1_h"]).json()["data"]
    row = next(x for x in mine if x["skillsetId"] == sid)
    assert row["selfScore"] == 4  # auto-updated to target


# ── SKL-10 manager suggest ───────────────────────────────────────────────────
def test_suggest_accept_reject_and_antinag(api, world):
    sid = world["taxonomy"]["react"].id
    # manager suggests to own-team member
    sug = api.post("/api/goals/suggest",
                   json={"userId": world["u1"].id, "skillsetId": sid, "targetLevel": 4, "note": "grow"},
                   headers=world["mgr_h"])
    assert sug.status_code == 201
    gid = sug.json()["data"]["id"]
    assert sug.json()["data"]["suggestedBy"] == world["mgr"].id
    # user sees + accepts
    assert api.post(f"/api/goals/me/{gid}/accept", headers=world["u1_h"]).status_code == 200
    # off-team suggest -> 403
    assert api.post("/api/goals/suggest",
                    json={"userId": world["u1"].id, "skillsetId": world["taxonomy"]["ts"].id, "targetLevel": 3},
                    headers=world["mgr2_h"]).status_code == 403


def test_reject_then_resuggest_within_7_days_blocked(api, world):
    sid = world["taxonomy"]["ts"].id
    g = api.post("/api/goals/suggest",
                 json={"userId": world["u1"].id, "skillsetId": sid, "targetLevel": 3},
                 headers=world["mgr_h"]).json()["data"]
    api.post(f"/api/goals/me/{g['id']}/reject", json={"reason": "later"}, headers=world["u1_h"])
    # re-suggest same skillset within 7 days -> 422
    again = api.post("/api/goals/suggest",
                     json={"userId": world["u1"].id, "skillsetId": sid, "targetLevel": 3},
                     headers=world["mgr_h"])
    assert again.status_code == 422


def test_goals_me_scope(api, world):
    assert api.get("/api/goals/me", headers=world["u1_h"]).status_code == 200
