"""PRJ tests (PRJ-01..06) — pytest + httpx TestClient, offline SQLite.

Covers:
- PRJ-01: Create locks status to PLANNING; RBAC; list scoping; archived hidden by default;
  legal/illegal lifecycle transitions; ADMIN-only restore from ARCHIVED; soft-delete.
- PRJ-02: Add/edit/delete requirements; duplicate skillset rejected; read-only on
  CLOSED/ARCHIVED (manager blocked, ADMIN override allowed).
- PRJ-03: Add member to PLANNING/ACTIVE ok; CLOSED/ARCHIVED blocked; remove=soft (out_date);
  past section populated; candidate match badge (manager-score precedence).
- PRJ-04: /me returns only caller's own allocations (current + past); no contact-info leak.
- PRJ-05: MANAGER out-of-scope project → 403.
- PRJ-06: Coverage GREEN/AMBER/RED buckets; upskill + bring-in suggestions; no AI call.
"""
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool


@compiles(BigInteger, "sqlite")
def _prj_bigint(element, compiler, **kw):  # noqa: ANN001
    return "INTEGER"


import app.db.base  # noqa: F401 — registers all models in metadata
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.base import Base
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.project_skill_requirement import ProjectSkillRequirement
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.user import User

TODAY = date.today()
SEED_PW = "Passw0rd!1"


# ── SQLite fixtures ───────────────────────────────────────────────────────────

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


# ── helpers ───────────────────────────────────────────────────────────────────

def _tok(api, email: str) -> str:
    r = api.post("/api/auth/login", json={"email": email, "password": SEED_PW})
    return r.json()["data"]["accessToken"]


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ── actors fixture ────────────────────────────────────────────────────────────

@pytest.fixture()
def actors(api, db):
    admin = User(email="admin@prj.example.com", password_hash=hash_password(SEED_PW),
                 full_name="Admin User", role="ADMIN", status="ACTIVE")
    mgr = User(email="mgr@prj.example.com", password_hash=hash_password(SEED_PW),
               full_name="Manager One", role="MANAGER", status="ACTIVE")
    mgr2 = User(email="mgr2@prj.example.com", password_hash=hash_password(SEED_PW),
                full_name="Manager Two", role="MANAGER", status="ACTIVE")
    user1 = User(email="u1@prj.example.com", password_hash=hash_password(SEED_PW),
                 full_name="Alice Nguyen", role="USER", status="ACTIVE")
    user2 = User(email="u2@prj.example.com", password_hash=hash_password(SEED_PW),
                 full_name="Bob Tran", role="USER", status="ACTIVE")
    db.add_all([admin, mgr, mgr2, user1, user2])
    db.commit()
    for u in [admin, mgr, mgr2, user1, user2]:
        db.refresh(u)
    return {
        "admin": admin, "mgr": mgr, "mgr2": mgr2, "user1": user1, "user2": user2,
        "admin_h": _h(_tok(api, "admin@prj.example.com")),
        "mgr_h": _h(_tok(api, "mgr@prj.example.com")),
        "mgr2_h": _h(_tok(api, "mgr2@prj.example.com")),
        "user1_h": _h(_tok(api, "u1@prj.example.com")),
    }


@pytest.fixture()
def skills(db):
    s1 = Skillset(name="React", department_id=1,
                  level_descriptions={"1": "a", "2": "b", "3": "c", "4": "d", "5": "e"})
    s2 = Skillset(name="Python", department_id=1,
                  level_descriptions={"1": "a", "2": "b", "3": "c", "4": "d", "5": "e"})
    db.add_all([s1, s2])
    db.commit()
    db.refresh(s1)
    db.refresh(s2)
    return s1, s2


# ─── PRJ-01: CRUD + lifecycle ─────────────────────────────────────────────────

def test_create_ignores_status_locks_planning(api, actors):
    """Status in request body must be ignored; created project is always PLANNING."""
    r = api.post("/api/projects",
                 json={"name": "Demo Project", "status": "ACTIVE"},
                 headers=actors["mgr_h"])
    assert r.status_code == 201
    data = r.json()["data"]
    assert data["status"] == "PLANNING"
    assert data["code"].startswith("PRJ-")
    assert data["name"] == "Demo Project"


def test_create_requires_manager_or_admin(api, actors):
    """Regular USER cannot create a project."""
    r = api.post("/api/projects", json={"name": "Denied"},
                 headers=actors["user1_h"])
    assert r.status_code == 403


def test_list_user_sees_only_own_projects(api, actors, db):
    """USER only sees projects they're allocated to."""
    r = api.post("/api/projects", json={"name": "Invisible"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    # user1 is not a member → empty list
    r1 = api.get("/api/projects", headers=actors["user1_h"])
    assert r1.json()["data"]["totalElements"] == 0
    # allocate user1
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    r2 = api.get("/api/projects", headers=actors["user1_h"])
    assert r2.json()["data"]["totalElements"] == 1


def test_list_archived_hidden_by_default(api, actors):
    """ARCHIVED projects are hidden from the default list; visible with ?status=ARCHIVED."""
    r = api.post("/api/projects", json={"name": "ArchHide"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    for s in ("ACTIVE", "CLOSED", "ARCHIVED"):
        api.post(f"/api/projects/{pid}/status", json={"status": s},
                 headers=actors["mgr_h"])
    # default list hides archived
    r2 = api.get("/api/projects", headers=actors["mgr_h"])
    ids = [p["id"] for p in r2.json()["data"]["items"]]
    assert pid not in ids
    # explicit archived filter shows it
    r3 = api.get("/api/projects?status=ARCHIVED", headers=actors["mgr_h"])
    ids = [p["id"] for p in r3.json()["data"]["items"]]
    assert pid in ids


def test_get_detail(api, actors):
    r = api.post("/api/projects",
                 json={"name": "Detail", "customer": "Acme", "description": "desc"},
                 headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.get(f"/api/projects/{pid}", headers=actors["mgr_h"])
    assert r2.status_code == 200
    d = r2.json()["data"]
    assert d["customer"] == "Acme"
    assert d["description"] == "desc"


def test_get_project_out_of_scope_returns_403(api, actors):
    """mgr2 cannot access mgr's project — 403, not 404."""
    r = api.post("/api/projects", json={"name": "Private"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.get(f"/api/projects/{pid}", headers=actors["mgr2_h"])
    assert r2.status_code == 403


def test_patch_project_basics(api, actors):
    r = api.post("/api/projects", json={"name": "Old"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.patch(f"/api/projects/{pid}",
                   json={"name": "New", "customer": "Corp"},
                   headers=actors["mgr_h"])
    assert r2.status_code == 200
    d = r2.json()["data"]
    assert d["name"] == "New"
    assert d["customer"] == "Corp"


def test_status_legal_transitions_audited(api, actors):
    """PLANNING→ACTIVE→CLOSED→ARCHIVED all succeed."""
    r = api.post("/api/projects", json={"name": "Lifecycle"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    for target in ("ACTIVE", "CLOSED", "ARCHIVED"):
        r2 = api.post(f"/api/projects/{pid}/status",
                      json={"status": target}, headers=actors["mgr_h"])
        assert r2.status_code == 200, f"transition to {target} failed: {r2.text}"
        assert r2.json()["data"]["status"] == target


def test_status_reopen_closed_to_active(api, actors):
    """CLOSED→ACTIVE (reopen) is allowed."""
    r = api.post("/api/projects", json={"name": "Reopen"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"}, headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
                  headers=actors["mgr_h"])
    assert r2.status_code == 200
    assert r2.json()["data"]["status"] == "ACTIVE"


def test_illegal_transition_planning_to_closed(api, actors):
    """PLANNING→CLOSED skips ACTIVE — must be rejected with 422."""
    r = api.post("/api/projects", json={"name": "BadTrans"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
                  headers=actors["mgr_h"])
    assert r2.status_code == 422


def test_illegal_transition_archived_to_active_non_admin(api, actors):
    """ARCHIVED→ACTIVE is not a valid transition for MANAGER."""
    r = api.post("/api/projects", json={"name": "ArchTrans"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    for s in ("ACTIVE", "CLOSED", "ARCHIVED"):
        api.post(f"/api/projects/{pid}/status", json={"status": s},
                 headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
                  headers=actors["mgr_h"])
    assert r2.status_code == 422


def test_archived_restore_admin_only(api, actors):
    """Only ADMIN can restore ARCHIVED→CLOSED; MANAGER gets 422."""
    r = api.post("/api/projects", json={"name": "ArchRestore"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    for s in ("ACTIVE", "CLOSED", "ARCHIVED"):
        api.post(f"/api/projects/{pid}/status", json={"status": s},
                 headers=actors["mgr_h"])
    # Manager fails
    r2 = api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
                  headers=actors["mgr_h"])
    assert r2.status_code == 422
    # Admin succeeds
    r3 = api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
                  headers=actors["admin_h"])
    assert r3.status_code == 200
    assert r3.json()["data"]["status"] == "CLOSED"


def test_soft_delete_admin_only(api, actors):
    """ADMIN soft-deletes (deleted_at); MANAGER gets 403; project vanishes from list."""
    r = api.post("/api/projects", json={"name": "ToDelete"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    # Manager cannot delete
    assert api.delete(f"/api/projects/{pid}", headers=actors["mgr_h"]).status_code == 403
    # Admin can
    r3 = api.delete(f"/api/projects/{pid}", headers=actors["admin_h"])
    assert r3.status_code == 200
    # Vanishes from default list
    ids = [p["id"] for p in
           api.get("/api/projects", headers=actors["admin_h"]).json()["data"]["items"]]
    assert pid not in ids


# ─── PRJ-02: Skill Requirements ───────────────────────────────────────────────

def test_add_requirement_201(api, actors, skills):
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "ReqProj"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 3},
                  headers=actors["mgr_h"])
    assert r2.status_code == 201
    d = r2.json()["data"]
    assert d["skillsetId"] == s1.id
    assert d["minLevel"] == 3
    assert d["skill"] == "React"


def test_add_duplicate_skillset_rejected(api, actors, skills):
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "DupReq"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 2}, headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 4}, headers=actors["mgr_h"])
    assert r2.status_code == 422
    assert "already required" in r2.json()["message"].lower()


def test_requirements_readonly_on_closed_for_manager(api, actors, skills):
    """CLOSED project: MANAGER cannot add/edit/delete requirements."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "ClosedReq"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
             headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
             headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["mgr_h"])
    assert r2.status_code == 422
    msg = r2.json()["message"].lower()
    assert "closed" in msg or "reopen" in msg


def test_requirements_admin_override_on_closed(api, actors, skills):
    """ADMIN can add requirements even on a CLOSED project."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "AdminOverride"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
             headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
             headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["admin_h"])
    assert r2.status_code == 201


def test_edit_requirement(api, actors, skills):
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "EditReq"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 2}, headers=actors["mgr_h"])
    req_id = r2.json()["data"]["id"]
    r3 = api.patch(f"/api/projects/{pid}/requirements/{req_id}",
                   json={"minLevel": 5}, headers=actors["mgr_h"])
    assert r3.status_code == 200
    assert r3.json()["data"]["minLevel"] == 5


def test_delete_requirement(api, actors, skills):
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "DelReq"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.post(f"/api/projects/{pid}/requirements",
                  json={"skillsetId": s1.id, "minLevel": 2}, headers=actors["mgr_h"])
    req_id = r2.json()["data"]["id"]
    assert api.delete(f"/api/projects/{pid}/requirements/{req_id}",
                      headers=actors["mgr_h"]).status_code == 200
    reqs = api.get(f"/api/projects/{pid}/requirements",
                   headers=actors["mgr_h"]).json()["data"]
    assert len(reqs) == 0


# ─── PRJ-03: Members + Candidates ─────────────────────────────────────────────

def test_add_member_to_planning_ok(api, actors):
    r = api.post("/api/projects", json={"name": "AddMem"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    r2 = api.post(f"/api/projects/{pid}/members",
                  json={"userId": actors["user1"].id, "projectRole": "QA",
                        "joinDate": str(TODAY)},
                  headers=actors["mgr_h"])
    assert r2.status_code == 201
    assert r2.json()["data"]["userId"] == actors["user1"].id


def test_add_member_to_active_ok(api, actors):
    r = api.post("/api/projects", json={"name": "AddMemActive"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
             headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/members",
                  json={"userId": actors["user1"].id, "projectRole": "Dev",
                        "joinDate": str(TODAY)},
                  headers=actors["mgr_h"])
    assert r2.status_code == 201


def test_add_member_to_closed_blocked(api, actors):
    r = api.post("/api/projects", json={"name": "ClosedMem"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/status", json={"status": "ACTIVE"},
             headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/status", json={"status": "CLOSED"},
             headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/members",
                  json={"userId": actors["user1"].id, "projectRole": "Dev",
                        "joinDate": str(TODAY)},
                  headers=actors["mgr_h"])
    assert r2.status_code == 422
    msg = r2.json()["message"].lower()
    assert "closed" in msg or "reopen" in msg


def test_add_member_to_archived_blocked(api, actors):
    r = api.post("/api/projects", json={"name": "ArchMem"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    for s in ("ACTIVE", "CLOSED", "ARCHIVED"):
        api.post(f"/api/projects/{pid}/status", json={"status": s},
                 headers=actors["mgr_h"])
    r2 = api.post(f"/api/projects/{pid}/members",
                  json={"userId": actors["user1"].id, "projectRole": "Dev",
                        "joinDate": str(TODAY)},
                  headers=actors["mgr_h"])
    assert r2.status_code == 422


def test_remove_member_soft_out_date_and_past_section(api, actors):
    """Remove sets out_date=today; member moves to past section; history intact."""
    r = api.post("/api/projects", json={"name": "SoftRemove"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    # Remove
    rd = api.delete(f"/api/projects/{pid}/members/{actors['user1'].id}",
                    headers=actors["mgr_h"])
    assert rd.status_code == 200
    # Current=0, past=1
    r2 = api.get(f"/api/projects/{pid}/members", headers=actors["mgr_h"])
    sections = r2.json()["data"]
    assert len(sections["current"]) == 0
    assert len(sections["past"]) == 1
    assert sections["past"][0]["userId"] == actors["user1"].id
    assert sections["past"][0]["outDate"] is not None


def test_candidates_match_badge_correct(api, actors, db, skills):
    """Match badge = N met / M total using manager-score precedence."""
    s1, s2 = skills
    r = api.post("/api/projects", json={"name": "Candidates"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s2.id, "minLevel": 3}, headers=actors["mgr_h"])
    # user1: s1 manager_score=4 (meets 3), s2 self_score=2 (misses 3)
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s1.id,
                           self_score=2, manager_score=4))
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s2.id,
                           self_score=2, manager_score=None))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/candidates", headers=actors["mgr_h"])
    assert r2.status_code == 200
    candidates = r2.json()["data"]
    u1 = next((c for c in candidates if c["userId"] == actors["user1"].id), None)
    assert u1 is not None
    assert u1["totalRequired"] == 2
    assert u1["matchedCount"] == 1  # only s1 met via manager_score=4; s2 effective=2<3


def test_candidates_manager_score_precedence(api, actors, db, skills):
    """manager_score wins over self_score in match badge computation."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "Precedence"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["mgr_h"])
    # self=5 (meets), manager=1 (doesn't) → effective=1 → NO match
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s1.id,
                           self_score=5, manager_score=1))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/candidates", headers=actors["mgr_h"])
    u1 = next(c for c in r2.json()["data"] if c["userId"] == actors["user1"].id)
    assert u1["matchedCount"] == 0  # manager_score=1 < minLevel=3


# ─── PRJ-04: My Projects ──────────────────────────────────────────────────────

def test_my_projects_current_and_past(api, actors):
    """GET /api/projects/me returns current + past allocations."""
    r = api.post("/api/projects", json={"name": "MyProj"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    r2 = api.get("/api/projects/me", headers=actors["user1_h"])
    assert r2.status_code == 200
    data = r2.json()["data"]
    assert len(data["current"]) == 1
    assert data["current"][0]["id"] == pid
    assert data["current"][0]["projectRole"] == "Dev"
    assert len(data["past"]) == 0
    # Remove → should move to past
    api.delete(f"/api/projects/{pid}/members/{actors['user1'].id}",
               headers=actors["mgr_h"])
    r3 = api.get("/api/projects/me", headers=actors["user1_h"])
    d3 = r3.json()["data"]
    assert len(d3["current"]) == 0
    assert len(d3["past"]) == 1


def test_my_projects_no_contact_info_leak(api, actors):
    """GET /api/projects/me must not expose other members' email/full_name."""
    r = api.post("/api/projects", json={"name": "PrivacyTest"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user2"].id, "projectRole": "QA",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    r2 = api.get("/api/projects/me", headers=actors["user1_h"])
    resp_str = str(r2.json())
    # user2's contact details must NOT appear
    assert "u2@prj.example.com" not in resp_str
    assert "Bob Tran" not in resp_str


# ─── PRJ-05 / RBAC: out-of-scope → 403 ──────────────────────────────────────

def test_manager_out_of_scope_403(api, actors, skills):
    """mgr2 cannot write to mgr's project."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "MgrScope"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    # PATCH
    assert api.patch(f"/api/projects/{pid}",
                     json={"name": "Hack"}, headers=actors["mgr2_h"]).status_code == 403
    # POST requirement
    assert api.post(f"/api/projects/{pid}/requirements",
                    json={"skillsetId": s1.id, "minLevel": 3},
                    headers=actors["mgr2_h"]).status_code == 403
    # POST member
    assert api.post(f"/api/projects/{pid}/members",
                    json={"userId": actors["user1"].id, "projectRole": "Dev",
                          "joinDate": str(TODAY)},
                    headers=actors["mgr2_h"]).status_code == 403
    # DELETE project
    assert api.delete(f"/api/projects/{pid}", headers=actors["mgr2_h"]).status_code == 403


# ─── PRJ-06: Coverage dashboard ───────────────────────────────────────────────

def test_coverage_green_amber_red_buckets(api, actors, db, skills):
    """Coverage buckets computed correctly per minLevel."""
    s1, s2 = skills
    r = api.post("/api/projects", json={"name": "Coverage"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s2.id, "minLevel": 3}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user2"].id, "projectRole": "QA",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    # user1: s1=4 (meets 3), s2=1 (misses 3)
    # user2: s1=4 (meets 3), s2=5 (meets 3)
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s1.id, self_score=4))
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s2.id, self_score=1))
    db.add(SkillAssessment(user_id=actors["user2"].id, skillset_id=s1.id, self_score=4))
    db.add(SkillAssessment(user_id=actors["user2"].id, skillset_id=s2.id, self_score=5))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/coverage", headers=actors["mgr_h"])
    assert r2.status_code == 200
    reqs = {req["skillsetId"]: req for req in r2.json()["data"]["requirements"]}
    # s1: both meet 4≥3 → GREEN (2/2 = 100%)
    assert reqs[s1.id]["status"] == "GREEN"
    assert reqs[s1.id]["metCount"] == 2
    # s2: 1/2 meets → AMBER (50%)
    assert reqs[s2.id]["status"] == "AMBER"
    assert reqs[s2.id]["metCount"] == 1


def test_coverage_red_when_none_meet(api, actors, db, skills):
    """RED when no current member meets the requirement."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "RedCov"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 5}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s1.id, self_score=2))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/coverage", headers=actors["mgr_h"])
    req = r2.json()["data"]["requirements"][0]
    assert req["status"] == "RED"
    assert req["metCount"] == 0
    summary = r2.json()["data"]["summary"]
    assert summary["red"] == 1
    assert summary["green"] == 0


def test_coverage_upskill_candidate(api, actors, db, skills):
    """Member just below minLevel appears in upskillCandidates."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "Upskill"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 4}, headers=actors["mgr_h"])
    api.post(f"/api/projects/{pid}/members",
             json={"userId": actors["user1"].id, "projectRole": "Dev",
                   "joinDate": str(TODAY)},
             headers=actors["mgr_h"])
    db.add(SkillAssessment(user_id=actors["user1"].id, skillset_id=s1.id, self_score=3))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/coverage", headers=actors["mgr_h"])
    req = r2.json()["data"]["requirements"][0]
    assert req["status"] == "RED"  # 3 < 4 → doesn't meet; 0/1 → 0% → RED
    upskill_ids = [c["userId"] for c in req["upskillCandidates"]]
    assert actors["user1"].id in upskill_ids


def test_coverage_bring_in_candidate(api, actors, db, skills):
    """Non-member who meets the gap appears in bringInCandidates."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "BringIn"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 3}, headers=actors["mgr_h"])
    # user2 is NOT a member but has score=4 (meets 3)
    db.add(SkillAssessment(user_id=actors["user2"].id, skillset_id=s1.id, self_score=4))
    db.commit()
    r2 = api.get(f"/api/projects/{pid}/coverage", headers=actors["mgr_h"])
    req = r2.json()["data"]["requirements"][0]
    bring_in_ids = [c["userId"] for c in req["bringInCandidates"]]
    assert actors["user2"].id in bring_in_ids


def test_coverage_no_ai_call(api, actors, skills):
    """Coverage endpoint is deterministic rule-based — no 503 from AI."""
    s1, _ = skills
    r = api.post("/api/projects", json={"name": "NoAI"}, headers=actors["mgr_h"])
    pid = r.json()["data"]["id"]
    api.post(f"/api/projects/{pid}/requirements",
             json={"skillsetId": s1.id, "minLevel": 2}, headers=actors["mgr_h"])
    r2 = api.get(f"/api/projects/{pid}/coverage", headers=actors["mgr_h"])
    # Must return 200 (not 503), even without Anthropic API key configured
    assert r2.status_code == 200
