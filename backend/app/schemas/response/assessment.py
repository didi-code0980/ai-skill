"""Assessment & goal response bodies. Shapes follow API_CONTRACT.md §4 (assessments) and §9 (goals)."""
from datetime import datetime

from app.schemas.common import CamelModel


class AssessmentResponse(CamelModel):
    id: int
    user_id: int
    skillset_id: int
    skill: str  # resolved name
    self_score: int | None = None
    manager_score: int | None = None
    score: int | None = None  # COALESCE(manager, self)
    score_source: str | None = None  # MANAGER / SELF / null
    self_note: str | None = None
    manager_note: str | None = None
    level_description: str | None = None  # description for the effective level
    assessed_by: int | None = None
    assessed_at: datetime | None = None


class AssessmentHistoryEntry(CamelModel):
    id: int
    field: str  # SELF / MANAGER
    old_value: int | None = None
    new_value: int | None = None
    changed_by: int
    changed_by_name: str | None = None
    changed_at: datetime | None = None


class MatrixCell(CamelModel):
    self_score: int | None = None
    manager_score: int | None = None
    score: int | None = None
    score_source: str | None = None
    needs_review: bool = False


class MatrixMember(CamelModel):
    user_id: int
    code: str
    name: str
    initials: str
    cells: dict[str, MatrixCell] = {}  # keyed by skillsetId (string)


class TeamMatrixResponse(CamelModel):
    team_id: int
    team_name: str
    skillsets: list[dict] = []  # [{ id, name }]
    members: list[MatrixMember] = []


class GoalResponse(CamelModel):
    id: int
    user_id: int
    skillset_id: int
    skill: str
    current_level: int | None = None
    target_level: int
    gap: int | None = None
    note: str | None = None
    suggested_by: int | None = None
    suggested_by_name: str | None = None
    status: str
    completed_at: datetime | None = None
    progress: float = 0.0  # current/target (0..1)
