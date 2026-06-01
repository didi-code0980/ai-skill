"""Assessment & goal request bodies (SKL-05..10)."""
from pydantic import ConfigDict, Field

from app.schemas.common import CamelModel


class SelfAssessRequest(CamelModel):
    # managerScore is intentionally NOT a field here — never writable via the self endpoint.
    model_config = ConfigDict(extra="ignore")

    self_score: int = Field(ge=1, le=5)
    self_note: str | None = Field(default=None, max_length=1000)


class ReviewRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    manager_score: int = Field(ge=1, le=5)
    manager_note: str | None = Field(default=None, max_length=1000)


class CreateGoalRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    skillset_id: int
    target_level: int = Field(ge=1, le=5)
    note: str | None = Field(default=None, max_length=1000)


class UpdateGoalRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    target_level: int | None = Field(default=None, ge=1, le=5)
    note: str | None = Field(default=None, max_length=1000)


class SuggestGoalRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    user_id: int
    skillset_id: int
    target_level: int = Field(ge=1, le=5)
    note: str | None = Field(default=None, max_length=1000)


class RejectGoalRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    reason: str | None = Field(default=None, max_length=500)
