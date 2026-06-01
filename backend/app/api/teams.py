"""Teams router (TEM-01..04). Thin controllers; all rules + scope live in TeamService.

Scope: ADMIN all; MANAGER own team(s) only (+ cross-team read if CFG-02 allows); USER 403.
Out-of-scope team for a manager -> 403 (no 404 leak).
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse, PageResponse
from app.schemas.request.team import (
    AddMemberRequest,
    AddNoteRequest,
    CreateTeamRequest,
    RepositionMemberRequest,
    UpdateTeamRequest,
)
from app.schemas.response.team import (
    AddMemberResult,
    ChangeLogResponse,
    MemberDetailResponse,
    MemberNoteResponse,
    MemberNotesResponse,
    TeamMemberResponse,
    TeamMembersResponse,
    TeamResponse,
)
from app.services.team_service import TeamService

router = APIRouter(tags=["teams"])


# ── TEM-01 CRUD ───────────────────────────────────────────────────────────────
@router.get("", response_model=ApiResponse[PageResponse[TeamResponse]])
def list_teams(page: int = 1, size: int = 20, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).list_teams(current, page, size))


@router.post("", status_code=201, response_model=ApiResponse[TeamResponse])
def create_team(body: CreateTeamRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).create_team(current, body), "Team created")


@router.get("/{team_id}", response_model=ApiResponse[TeamResponse])
def get_team(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).get_team(current, team_id))


@router.patch("/{team_id}", response_model=ApiResponse[TeamResponse])
def update_team(team_id: int, body: UpdateTeamRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).update_team(current, team_id, body), "Team updated")


@router.delete("/{team_id}", response_model=ApiResponse)
def delete_team(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    TeamService(db).delete_team(current, team_id)
    return ApiResponse.ok(None, "Team deleted")


# ── TEM-02 members ────────────────────────────────────────────────────────────
@router.get("/{team_id}/members", response_model=ApiResponse[TeamMembersResponse])
def list_members(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).list_members(current, team_id))


@router.post("/{team_id}/members", status_code=201, response_model=ApiResponse[AddMemberResult])
def add_member(team_id: int, body: AddMemberRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).add_member(current, team_id, body), "Member added")


@router.patch("/{team_id}/members/{user_id}", response_model=ApiResponse[TeamMemberResponse])
def reposition_member(team_id: int, user_id: int, body: RepositionMemberRequest,
                      current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).reposition_member(current, team_id, user_id, body), "Member updated")


@router.delete("/{team_id}/members/{user_id}", response_model=ApiResponse)
def remove_member(team_id: int, user_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    TeamService(db).remove_member(current, team_id, user_id)
    return ApiResponse.ok(None, "Member removed")


# ── TEM-03 member detail + notes ──────────────────────────────────────────────
@router.get("/{team_id}/members/{user_id}", response_model=ApiResponse[MemberDetailResponse])
def member_detail(team_id: int, user_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).member_detail(current, team_id, user_id))


@router.get("/{team_id}/members/{user_id}/notes", response_model=ApiResponse[MemberNotesResponse])
def list_notes(team_id: int, user_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(MemberNotesResponse(items=TeamService(db).list_notes(current, team_id, user_id)))


@router.post("/{team_id}/members/{user_id}/notes", status_code=201, response_model=ApiResponse[MemberNoteResponse])
def add_note(team_id: int, user_id: int, body: AddNoteRequest,
             current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).add_note(current, team_id, user_id, body), "Note added")


# ── TEM-04 member activity / change-log ───────────────────────────────────────
@router.get("/{team_id}/members/{user_id}/activity", response_model=ApiResponse[PageResponse[ChangeLogResponse]])
def member_activity(team_id: int, user_id: int, action: str | None = None, page: int = 1, size: int = 20,
                    current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(TeamService(db).member_activity(current, team_id, user_id, action, page, size))


@router.get("/{team_id}/members/{user_id}/change-log", response_model=ApiResponse[PageResponse[ChangeLogResponse]])
def member_change_log(team_id: int, user_id: int, action: str | None = None, page: int = 1, size: int = 20,
                      current=Depends(get_current_user), db: Session = Depends(get_db)):
    # Alias of /activity (API_CONTRACT.md §6 uses /change-log).
    return ApiResponse.ok(TeamService(db).member_activity(current, team_id, user_id, action, page, size))
