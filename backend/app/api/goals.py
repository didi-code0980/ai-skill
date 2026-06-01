"""Goals router (SKL-09, SKL-10). Thin controllers; rules + scope in GoalService."""
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.assessment import (
    CreateGoalRequest,
    RejectGoalRequest,
    SuggestGoalRequest,
    UpdateGoalRequest,
)
from app.schemas.response.assessment import GoalResponse
from app.services.goal_service import GoalService

router = APIRouter(tags=["goals"])


# ── SKL-09 my goals ───────────────────────────────────────────────────────────
@router.get("/me", response_model=ApiResponse[list[GoalResponse]])
def my_goals(current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).list_mine(current))


@router.post("/me", status_code=201, response_model=ApiResponse[GoalResponse])
def create_goal(body: CreateGoalRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).create_mine(current, body), "Goal created")


@router.patch("/me/{goal_id}", response_model=ApiResponse[GoalResponse])
def update_goal(goal_id: int, body: UpdateGoalRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).update_mine(current, goal_id, body), "Goal updated")


@router.post("/me/{goal_id}/complete", response_model=ApiResponse[GoalResponse])
def complete_goal(goal_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).complete_mine(current, goal_id), "Goal completed")


@router.post("/me/{goal_id}/accept", response_model=ApiResponse[GoalResponse])
def accept_goal(goal_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).accept(current, goal_id), "Goal accepted")


@router.post("/me/{goal_id}/reject", response_model=ApiResponse[GoalResponse])
def reject_goal(goal_id: int, body: RejectGoalRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).reject(current, goal_id, body, None), "Goal rejected")


# ── SKL-10 manager suggests ───────────────────────────────────────────────────
@router.post("/suggest", status_code=201, response_model=ApiResponse[GoalResponse])
def suggest_goal(body: SuggestGoalRequest, bg: BackgroundTasks,
                 current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(GoalService(db).suggest(current, body, bg), "Goal suggested")
