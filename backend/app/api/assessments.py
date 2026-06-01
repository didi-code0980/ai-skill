"""Assessments router (SKL-05..08). Thin controllers; rules + scope in AssessmentService.

Route order: the static /me and /export and /team/... paths are declared before the
/{user_id}/{skillset_id} patterns so they aren't shadowed.
"""
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.assessment import ReviewRequest, SelfAssessRequest
from app.schemas.response.assessment import (
    AssessmentHistoryEntry,
    AssessmentResponse,
    TeamMatrixResponse,
)
from app.services.assessment_service import AssessmentService

router = APIRouter(tags=["assessments"])
XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


# ── SKL-05 self ───────────────────────────────────────────────────────────────
@router.get("/me", response_model=ApiResponse[list[AssessmentResponse]])
def my_assessments(current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssessmentService(db).list_mine(current))


@router.put("/me/{skillset_id}", response_model=ApiResponse[AssessmentResponse])
def upsert_self(skillset_id: int, body: SelfAssessRequest,
                current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssessmentService(db).upsert_self(current, skillset_id, body), "Saved")


# ── SKL-08 export ─────────────────────────────────────────────────────────────
@router.get("/export")
def export_assessments(current=Depends(get_current_user), db: Session = Depends(get_db)):
    return Response(
        content=AssessmentService(db).export_xlsx(current),
        media_type=XLSX_MEDIA,
        headers={"Content-Disposition": "attachment; filename=assessments.xlsx"},
    )


# ── SKL-06 team matrix ────────────────────────────────────────────────────────
@router.get("/team/{team_id}/matrix", response_model=ApiResponse[TeamMatrixResponse])
def team_matrix(team_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssessmentService(db).team_matrix(current, team_id))


# ── SKL-06 review ─────────────────────────────────────────────────────────────
@router.put("/{user_id}/{skillset_id}/review", response_model=ApiResponse[AssessmentResponse])
def review(user_id: int, skillset_id: int, body: ReviewRequest,
           current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssessmentService(db).review(current, user_id, skillset_id, body), "Reviewed")


# ── SKL-07 history ────────────────────────────────────────────────────────────
@router.get("/{user_id}/{skillset_id}/history", response_model=ApiResponse[list[AssessmentHistoryEntry]])
def history(user_id: int, skillset_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(AssessmentService(db).history(current, user_id, skillset_id))
