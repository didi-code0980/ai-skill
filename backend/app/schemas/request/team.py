"""Team Management request bodies (TEM-01..03)."""
from datetime import date

from pydantic import ConfigDict, Field

from app.schemas.common import CamelModel


class CreateTeamRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=500)
    manager_id: int  # teams.manager_id is NOT NULL; ADMIN-only to set


class UpdateTeamRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=500)
    manager_id: int | None = None  # changing the manager is ADMIN-only (enforced in service)


class AddMemberRequest(CamelModel):
    # `teamRole` is derived (Manager if managerId==userId else Member) — accepted but ignored.
    model_config = ConfigDict(extra="ignore")

    user_id: int
    position_id: int | None = None
    join_date: date | None = None  # defaults to today in the service


class RepositionMemberRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    position_id: int | None = None


class AddNoteRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=2000)
