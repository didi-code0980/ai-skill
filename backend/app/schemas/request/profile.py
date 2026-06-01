"""Profile request bodies (AUT-06, AUT-08).

`extra="forbid"` makes read-only fields (email/role/position/team) a 422 if a client
tries to send them — enforcing the "read-only fields rejected" rule at the edge.
"""
from pydantic import ConfigDict, Field

from app.schemas.common import CamelModel


class UpdateProfileRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)


class UpdateSettingsRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    email_notifications: bool | None = None
    language: str | None = None  # validated to vi/en in the service
