"""Users router (USM-01..05) — ADMIN only. Thin controllers; rules live in UserService.

Canonical list/create/detail/activity live under /api/users. Lock/unlock/delete are
exposed both as verb routes here (per the feature brief) and as the contract's
PATCH /api/admin/users/{id}/status (see admin_users.py).
"""
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.schemas.common import ApiResponse, PageResponse
from app.schemas.request.user import CreateUserRequest
from app.schemas.response.user import ActivityResponse, UserDetailResponse, UserResponse
from app.services.user_service import UserService

router = APIRouter(tags=["users"])
admin_only = require_roles("ADMIN")


@router.get("", response_model=ApiResponse[PageResponse[UserResponse]])
def list_users(
    keyword: str | None = None,
    status: str | None = None,
    team_id: int | None = None,
    page: int = 1,
    size: int = 20,
    _: object = Depends(admin_only),
    db: Session = Depends(get_db),
):
    return ApiResponse.ok(UserService(db).list(keyword, status, team_id, page, size))


@router.post("", status_code=201, response_model=ApiResponse[UserDetailResponse])
def create_user(
    body: CreateUserRequest,
    bg: BackgroundTasks,
    _: object = Depends(admin_only),
    db: Session = Depends(get_db),
):
    return ApiResponse.ok(UserService(db).create(body, bg), "Account created")


@router.get("/{user_id}", response_model=ApiResponse[UserDetailResponse])
def get_user(user_id: int, _: object = Depends(admin_only), db: Session = Depends(get_db)):
    return ApiResponse.ok(UserService(db).get(user_id))


@router.get("/{user_id}/activity", response_model=ApiResponse[PageResponse[ActivityResponse]])
def user_activity(
    user_id: int, page: int = 1, size: int = 20,
    _: object = Depends(admin_only), db: Session = Depends(get_db),
):
    return ApiResponse.ok(UserService(db).activity(user_id, page, size))


@router.post("/{user_id}/lock", response_model=ApiResponse[UserResponse])
def lock_user(user_id: int, current=Depends(admin_only), db: Session = Depends(get_db)):
    return ApiResponse.ok(UserService(db).lock(current, user_id), "Account locked")


@router.post("/{user_id}/unlock", response_model=ApiResponse[UserResponse])
def unlock_user(user_id: int, current=Depends(admin_only), db: Session = Depends(get_db)):
    return ApiResponse.ok(UserService(db).unlock(current, user_id), "Account unlocked")


@router.delete("/{user_id}", response_model=ApiResponse[UserResponse])
def delete_user(user_id: int, current=Depends(admin_only), db: Session = Depends(get_db)):
    return ApiResponse.ok(UserService(db).delete(current, user_id), "Account deleted")
