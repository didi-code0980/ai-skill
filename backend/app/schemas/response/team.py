"""Team Management response bodies (TEM-01..04). Shapes follow API_CONTRACT.md §6."""
from datetime import date, datetime

from app.schemas.common import CamelModel


class TeamResponse(CamelModel):
    id: int
    code: str  # "TEM-001" (display)
    name: str
    description: str | None = None
    manager_id: int
    manager_name: str | None = None
    member_count: int = 0


class TeamMemberResponse(CamelModel):
    id: int  # the user's id
    code: str  # "USR-001"
    name: str
    initials: str
    job_title: str | None = None  # resolved position name
    position_id: int | None = None
    join_date: date | None = None
    left_at: datetime | None = None
    team_role: str = "Member"  # derived: Manager if managerId==userId else Member


class TeamMembersResponse(CamelModel):
    active: list[TeamMemberResponse] = []
    past: list[TeamMemberResponse] = []


class AddMemberResult(CamelModel):
    member: TeamMemberResponse
    moved: bool = False  # True when the user was moved out of a previous active team
    moved_from_team_id: int | None = None


class MemberNoteResponse(CamelModel):
    id: int
    author: str | None = None
    author_id: int
    text: str
    created_at: datetime | None = None


class MemberNotesResponse(CamelModel):
    items: list[MemberNoteResponse] = []


# --- TEM-03 aggregate slide-over ---
class MemberSkillBrief(CamelModel):
    skillset_id: int
    self_score: int | None = None
    manager_score: int | None = None
    score: int | None = None
    score_source: str | None = None


class MemberGoalBrief(CamelModel):
    id: int
    skillset_id: int
    target_level: int
    current_level: int | None = None
    status: str


class MemberDocumentBrief(CamelModel):
    id: int
    document_id: int
    status: str
    deadline: date | None = None


class MemberDetailResponse(CamelModel):
    profile: dict
    skills: list[MemberSkillBrief] = []
    goals: list[MemberGoalBrief] = []
    documents: list[MemberDocumentBrief] = []
    notes: list[MemberNoteResponse] = []


# --- TEM-04 change log / activity ---
class ChangeLogResponse(CamelModel):
    id: str  # synthetic id (source-prefixed) since rows come from two tables
    action: str
    detail: str
    actor: str | None = None
    actor_role: str | None = None
    occurred_at: datetime | None = None
    diff: dict | None = None  # { from, to }
