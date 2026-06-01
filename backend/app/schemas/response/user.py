"""User Management response bodies (USM-01..05).

UserResponse is the list-row shape (API_CONTRACT.md §2); UserDetailResponse adds the
editable/private fields. ActivityResponse is one audit-log timeline entry with the
old/new diff (sensitive fields masked in the service).
"""
from datetime import datetime

from app.schemas.common import CamelModel
from app.utils.display import user_code


class UserResponse(CamelModel):
    id: int
    code: str  # "USR-001" (display)
    full_name: str
    email: str
    role: str
    status: str
    avatar_url: str | None = None
    position: str | None = None  # resolved from positions.name
    team: str | None = None  # resolved team name
    joined_at: datetime | None = None  # = users.created_at
    last_login_at: datetime | None = None

    @classmethod
    def build(cls, user, position=None, team=None, last_login_at=None):
        return cls(
            id=user.id,
            code=user_code(user.id),
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            status=user.status,
            avatar_url=user.avatar_url,
            position=position,
            team=team,
            joined_at=getattr(user, "created_at", None),
            last_login_at=last_login_at,
        )


class UserDetailResponse(UserResponse):
    phone: str | None = None
    position_id: int | None = None
    team_id: int | None = None
    must_change_password: bool = False
    email_notifications: bool = True
    language: str = "vi"

    @classmethod
    def build(cls, user, position=None, team=None, team_id=None, last_login_at=None):
        return cls(
            id=user.id,
            code=user_code(user.id),
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            status=user.status,
            avatar_url=user.avatar_url,
            position=position,
            team=team,
            joined_at=getattr(user, "created_at", None),
            last_login_at=last_login_at,
            phone=user.phone,
            position_id=user.position_id,
            team_id=team_id,
            must_change_password=user.must_change_password,
            email_notifications=user.email_notifications,
            language=user.language,
        )


class ActivityResponse(CamelModel):
    id: int
    action: str
    entity_type: str
    entity_id: int | None = None
    old_data: dict | None = None  # sensitive fields masked
    new_data: dict | None = None
    ip_address: str | None = None
    user_agent: str | None = None
    occurred_at: datetime | None = None  # = audit_logs.created_at
