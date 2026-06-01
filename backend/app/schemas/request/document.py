"""Document & assignment request bodies (DOC-01..07)."""
from datetime import date

from pydantic import ConfigDict, Field

from app.schemas.common import CamelModel


class CreateDocumentRequest(CamelModel):
    """JSON body for LINK/VIDEO docs (PDF uses multipart — see the router)."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=3, max_length=255)
    type: str  # PDF | LINK | VIDEO (validated in the service)
    description: str | None = Field(default=None, max_length=2000)
    url: str | None = Field(default=None, max_length=1024)
    skillset_tags: list[int] = Field(min_length=1)  # >= 1 required


class UpdateDocumentRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=3, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    url: str | None = Field(default=None, max_length=1024)
    skillset_tags: list[int] | None = Field(default=None, min_length=1)


class AssignUserRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    document_id: int
    user_id: int
    deadline: date | None = None


class AssignTeamRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    document_id: int
    team_id: int
    deadline: date | None = None


class UpdateAssignmentStatusRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    status: str  # IN_PROGRESS | COMPLETED (validated in the service)
