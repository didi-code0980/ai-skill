"""Admin-users router — the contract's status endpoint (API_CONTRACT.md §2).

PATCH /api/admin/users/{id}/status with {action: LOCK|UNLOCK|DELETE}. This is the shape
the frontend service layer calls; the verb routes in users.py are an equivalent alias.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.user import UpdateStatusRequest
from app.schemas.response.user import UserResponse
from app.services.user_service import UserService

router = APIRouter(tags=["users"])


@router.patch("/{user_id}/status", response_model=ApiResponse[UserResponse])
def update_status(
    user_id: int,
    body: UpdateStatusRequest,
    current=Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
):
    return ApiResponse.ok(UserService(db).set_status(current, user_id, body.action), "Status updated")
