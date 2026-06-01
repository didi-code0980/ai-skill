"""User Management request bodies (USM-01..05). ADMIN-only surface."""
from pydantic import ConfigDict, EmailStr, Field

from app.schemas.common import CamelModel


class CreateUserRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    role: str  # ADMIN | MANAGER | USER (validated in the service)
    full_name: str = Field(min_length=2, max_length=150)
    position_id: int | None = None
    team_id: int | None = None


class UpdateStatusRequest(CamelModel):
    """PATCH /api/admin/users/{id}/status — API_CONTRACT.md §2."""

    model_config = ConfigDict(extra="forbid")

    action: str  # LOCK | UNLOCK | DELETE (validated in the service)
