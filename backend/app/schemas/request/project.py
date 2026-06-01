"""PRJ request schemas — thin validation only; business rules live in the service."""
from datetime import date

from pydantic import Field

from app.schemas.common import CamelModel


class CreateProjectRequest(CamelModel):
    name: str = Field(min_length=1, max_length=200)
    customer: str | None = None
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    # `status` is intentionally omitted — always locked to PLANNING at creation.


class UpdateProjectRequest(CamelModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    customer: str | None = None
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None


class StatusTransitionRequest(CamelModel):
    status: str  # target status — validated in service


class AddRequirementRequest(CamelModel):
    skillset_id: int
    min_level: int = Field(ge=1, le=5)


class UpdateRequirementRequest(CamelModel):
    min_level: int = Field(ge=1, le=5)


class AddMemberRequest(CamelModel):
    user_id: int
    project_role: str | None = None
    join_date: date


class UpdateMemberRequest(CamelModel):
    project_role: str | None = None
    out_date: date | None = None
