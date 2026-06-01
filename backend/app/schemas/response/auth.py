"""Auth response bodies — shapes per API_CONTRACT.md §1 (auth) and §2 (profile).

Wire format is camelCase; IDs are ints. `code` is the human display id (USR-001)
derived from the numeric id. Sensitive fields (password_hash, tokens) are never here.
"""
from datetime import datetime

from app.schemas.common import CamelModel
from app.utils import storage


class UserProfileResponse(CamelModel):
    id: int
    code: str  # display id, e.g. "USR-001" (derived from id)
    email: str
    full_name: str
    role: str
    status: str
    avatar_url: str | None = None
    phone: str | None = None
    position_id: int | None = None
    must_change_password: bool = False
    language: str = "vi"
    email_notifications: bool = True
    joined_at: datetime | None = None  # = users.created_at

    @classmethod
    def from_user(cls, user) -> "UserProfileResponse":
        # avatar_url stores the R2 object KEY; resolve to a public URL for the wire.
        avatar = storage.public_url(user.avatar_url) if user.avatar_url else None
        return cls(
            id=user.id,
            code=f"USR-{user.id:03d}",
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            status=user.status,
            avatar_url=avatar,
            phone=user.phone,
            position_id=user.position_id,
            must_change_password=user.must_change_password,
            language=user.language,
            email_notifications=user.email_notifications,
            joined_at=getattr(user, "created_at", None),
        )


class TokenResponse(CamelModel):
    """Returned by POST /api/auth/login."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    requires_password_change: bool = False
    user: UserProfileResponse


class AccessTokenResponse(CamelModel):
    """Returned by POST /api/auth/refresh — a fresh access token only."""

    access_token: str
    token_type: str = "bearer"
