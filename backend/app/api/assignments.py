"""Assignments router (DOC-02..07). Thin controllers; rules + scope in AssignmentService."""
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.document import AssignTeamRequest, AssignUserRequest, UpdateAssignmentStatusRequest
from app.schemas.response.document import (
    AssignmentResponse,
    AssignTeamResult,
    MyUpskillResponse,
    TeamProgressResponse,
)
from app.services.assignment_service import AssignmentService

router = APIRouter(tags=["assignments"])


# ── DOC-04 my upskill ─────────────────────────────────────────────────────────
@router.get("/me", response_model=ApiResponse[MyUpskillResponse])
def my_upskill(current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).my_upskill(current))


# ── DOC-02 assign to user ─────────────────────────────────────────────────────
@router.post("", status_code=201, response_model=ApiResponse[AssignmentResponse])
def assign_user(body: AssignUserRequest, bg: BackgroundTasks,
                current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).assign_user(current, body, bg), "Assigned")


# ── DOC-03 assign to team ─────────────────────────────────────────────────────
@router.post("/team", response_model=ApiResponse[AssignTeamResult])
def assign_team(body: AssignTeamRequest, bg: BackgroundTasks,
                current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).assign_team(current, body, bg), "Assigned to team")


# ── DOC-06 team progress ──────────────────────────────────────────────────────
@router.get("/team/{team_id}/progress", response_model=ApiResponse[TeamProgressResponse])
def team_progress(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).team_progress(current, team_id))


# ── DOC-05 status ─────────────────────────────────────────────────────────────
@router.patch("/{assignment_id}/status", response_model=ApiResponse[AssignmentResponse])
def update_status(assignment_id: int, body: UpdateAssignmentStatusRequest,
                  current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).update_status(current, assignment_id, body), "Status updated")


# ── DOC-07 reminder ───────────────────────────────────────────────────────────
@router.post("/{assignment_id}/remind", response_model=ApiResponse)
def remind(assignment_id: int, bg: BackgroundTasks,
           current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssignmentService(db).remind(current, assignment_id, bg), "Reminder sent")
