"""Shared FastAPI dependencies: DB session, current user, role guard.

A single HTTPBearer scheme gives Swagger the "Authorize" button so protected routes
can be exercised from /docs with `Authorization: Bearer <token>`.
"""
from collections.abc import Callable

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.enums import UserStatus
from app.core.exceptions import ApiException
from app.core.security import ACCESS_TOKEN, decode_token
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    # Imported here to avoid import cycles during app/Alembic metadata assembly.
    from app.models.user import User

    if creds is None or not creds.credentials:
        raise ApiException(401, "Not authenticated", "NOT_AUTHENTICATED")
    try:
        payload = decode_token(creds.credentials)
    except jwt.PyJWTError:
        raise ApiException(401, "Invalid or expired token", "INVALID_TOKEN")
    if payload.get("type") != ACCESS_TOKEN:
        raise ApiException(401, "Wrong token type", "INVALID_TOKEN")

    user_id = payload.get("sub")
    user = db.get(User, int(user_id)) if user_id else None
    if user is None or user.deleted_at is not None:
        raise ApiException(401, "User not found", "USER_NOT_FOUND")
    if user.status != UserStatus.ACTIVE:
        raise ApiException(403, "Account is not active", "ACCOUNT_INACTIVE")
    return user


def require_roles(*roles: str) -> Callable:
    """Dependency factory: allow only the given roles (ADMIN/MANAGER/USER)."""
    allowed = {str(r) for r in roles}

    def _guard(user=Depends(get_current_user)):
        if user.role not in allowed:
            raise ApiException(403, "Insufficient permissions", "FORBIDDEN")
        return user

    return _guard
