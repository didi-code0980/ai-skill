"""Auth router — thin controllers; all rules live in AuthService.

Routes (prefix /api/auth): login, refresh, logout, forgot-password,
reset-password, change-password. Responses use the ApiResponse envelope.
"""
from fastapi import APIRouter, BackgroundTasks, Depends, Request
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    ResetPasswordRequest,
)
from app.schemas.response.auth import AccessTokenResponse, TokenResponse
from app.services.auth_service import AuthService

router = APIRouter(tags=["auth"])


@router.post("/login", response_model=ApiResponse[TokenResponse])
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else None
    data = AuthService(db).login(body, ip=ip, user_agent=request.headers.get("user-agent"))
    return ApiResponse.ok(data)


@router.post("/refresh", response_model=ApiResponse[AccessTokenResponse])
def refresh(body: RefreshRequest, db: Session = Depends(get_db)):
    return ApiResponse.ok(AuthService(db).refresh(body.refresh_token))


@router.post("/logout", response_model=ApiResponse)
def logout(body: RefreshRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    AuthService(db).logout(current, body.refresh_token)
    return ApiResponse.ok(None, "Logged out")


@router.post("/forgot-password", response_model=ApiResponse)
def forgot_password(body: ForgotPasswordRequest, bg: BackgroundTasks, db: Session = Depends(get_db)):
    AuthService(db).request_password_reset(str(body.email), bg)
    # Always the same message whether or not the email exists (no enumeration).
    return ApiResponse.ok(None, "If this email exists, a reset link will be sent.")


@router.post("/reset-password", response_model=ApiResponse)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    AuthService(db).reset_password(body)
    return ApiResponse.ok(None, "Password reset successfully.")


@router.post("/change-password", response_model=ApiResponse)
def change_password(body: ChangePasswordRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    AuthService(db).change_password(current, body)
    return ApiResponse.ok(None, "Password changed successfully.")
