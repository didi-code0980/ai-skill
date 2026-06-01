"""Profile router — the authenticated user's own profile (AUT-06..10).

Canonical paths are /api/users/me* (API_CONTRACT.md §2; the FE service calls /users/me*).
This same router is also mounted at /api/profile/* as a deprecated back-compat alias
(see main.py). Every route resolves the caller from the bearer token; password_hash
and other secrets are never returned.
"""
from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse, PageResponse
from app.schemas.request.profile import UpdateProfileRequest, UpdateSettingsRequest
from app.schemas.response.auth import UserProfileResponse
from app.schemas.response.profile import AssessmentHistoryResponse, MyTeamResponse
from app.services.profile_service import ProfileService

router = APIRouter(tags=["profile"])


@router.get("/me", response_model=ApiResponse[UserProfileResponse])
def get_my_profile(current=Depends(get_current_user)):
    return ApiResponse.ok(UserProfileResponse.from_user(current))


@router.put("/me", response_model=ApiResponse[UserProfileResponse])
def update_my_profile(
    body: UpdateProfileRequest, current=Depends(get_current_user), db: Session = Depends(get_db)
):
    return ApiResponse.ok(ProfileService(db).update_profile(current, body), "Profile updated")


@router.patch("/me", response_model=ApiResponse[UserProfileResponse])
def patch_my_profile(
    body: UpdateProfileRequest, current=Depends(get_current_user), db: Session = Depends(get_db)
):
    # PATCH alias of PUT /me (the AUT feature spec uses PATCH; the contract uses PUT).
    return ApiResponse.ok(ProfileService(db).update_profile(current, body), "Profile updated")


@router.patch("/me/settings", response_model=ApiResponse[UserProfileResponse])
def update_my_settings(
    body: UpdateSettingsRequest, current=Depends(get_current_user), db: Session = Depends(get_db)
):
    return ApiResponse.ok(ProfileService(db).update_settings(current, body), "Settings updated")


@router.post("/me/avatar", response_model=ApiResponse[UserProfileResponse])
async def upload_my_avatar(
    file: UploadFile = File(...),
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = await file.read()
    return ApiResponse.ok(
        ProfileService(db).update_avatar(current, file.content_type or "", data), "Avatar updated"
    )


@router.get("/me/assessments", response_model=ApiResponse[PageResponse[AssessmentHistoryResponse]])
def my_assessment_history(
    page: int = 1, size: int = 20, current=Depends(get_current_user), db: Session = Depends(get_db)
):
    return ApiResponse.ok(ProfileService(db).list_assessments(current, page, size))


@router.get("/me/team", response_model=ApiResponse[MyTeamResponse])
def my_team(current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(ProfileService(db).my_team(current))
