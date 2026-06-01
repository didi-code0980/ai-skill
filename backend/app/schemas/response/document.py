"""Document & assignment response bodies. Shapes follow API_CONTRACT.md §8."""
from datetime import date, datetime

from app.schemas.common import CamelModel


class SkillsetTag(CamelModel):
    id: int
    name: str


class DocumentResponse(CamelModel):
    id: int
    code: str  # "DOC-001"
    title: str
    description: str | None = None
    type: str  # PDF / LINK / VIDEO
    url: str | None = None  # public URL (resolved from R2 key for PDFs)
    skillset_tags: list[SkillsetTag] = []
    created_by: int
    author: str | None = None
    created_at: datetime | None = None
    assigned_count: int = 0


class AssignmentResponse(CamelModel):
    id: int
    code: str  # "ASN-001"
    document_id: int
    title: str
    type: str
    skillset_tags: list[SkillsetTag] = []
    deadline: date | None = None
    deadline_state: str = "none"  # overdue / due_soon / future / none
    status: str
    assigned_by: int
    assigned_at: datetime | None = None
    completed_at: datetime | None = None


class AssignTeamResult(CamelModel):
    assigned_count: int = 0
    skipped_count: int = 0


class MyUpskillSummary(CamelModel):
    pending: int = 0
    overdue: int = 0
    completed: int = 0


class MyUpskillResponse(CamelModel):
    pending: list[AssignmentResponse] = []
    completed: list[AssignmentResponse] = []
    summary: MyUpskillSummary = MyUpskillSummary()


class ProgressMember(CamelModel):
    user_id: int
    name: str
    initials: str
    assigned: int = 0
    completed: int = 0
    overdue: int = 0
    progress_pct: int = 0


class TeamProgressResponse(CamelModel):
    team_id: int
    team_name: str
    team_avg_pct: int = 0
    members: list[ProgressMember] = []
