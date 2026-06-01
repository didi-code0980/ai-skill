"""PRJ response schemas — wire shapes per API_CONTRACT.md §7.

All fields serialise camelCase on the wire (inherited CamelModel alias_generator).
`code` is derived at response-build time (e.g. "PRJ-001") — not stored in DB.
"""
from datetime import date

from app.schemas.common import CamelModel


def project_code(project_id: int) -> str:
    """Display id derived from numeric key (matches UI "PRJ-001" format)."""
    return f"PRJ-{project_id:03d}"


# ── PRJ-01 ───────────────────────────────────────────────────────────────────

class ProjectResponse(CamelModel):
    id: int
    code: str                        # "PRJ-001"
    name: str
    customer: str | None = None
    status: str
    start_date: date | None = None
    end_date: date | None = None
    description: str | None = None
    member_count: int = 0
    requirement_count: int = 0


class ProjectDetailResponse(ProjectResponse):
    requirements: list["RequirementResponse"] = []
    allocations: list["MemberResponse"] = []  # current members (out_date IS NULL)


# ── PRJ-02 ───────────────────────────────────────────────────────────────────

class RequirementResponse(CamelModel):
    id: int
    skillset_id: int
    skill: str                       # resolved skillset name
    min_level: int


# ── PRJ-03 members ────────────────────────────────────────────────────────────

class MemberResponse(CamelModel):
    """Public member view: no email / phone — safe for all roles."""
    user_id: int
    name: str
    initials: str
    avatar_url: str | None = None
    project_role: str | None = None
    join_date: date
    out_date: date | None = None
    ai_matched: bool = False


class ProjectMembersResponse(CamelModel):
    current: list[MemberResponse]
    past: list[MemberResponse]


# ── PRJ-03 candidates ─────────────────────────────────────────────────────────

class AllocationBrief(CamelModel):
    """Workload hint: one active project allocation this candidate already has."""
    project_id: int
    project_name: str
    project_role: str | None = None


class CandidateResponse(CamelModel):
    user_id: int
    name: str
    initials: str
    avatar_url: str | None = None
    matched_count: int               # skills where effective score >= minLevel
    total_required: int              # total requirements on the project
    current_allocations: list[AllocationBrief] = []   # workload indicator


# ── PRJ-04 ───────────────────────────────────────────────────────────────────

class MyProjectItem(CamelModel):
    """Caller's own allocation on a project — no other member's info."""
    id: int
    code: str
    name: str
    customer: str | None = None
    status: str
    project_role: str | None = None
    join_date: date
    out_date: date | None = None


class MyProjectsResponse(CamelModel):
    current: list[MyProjectItem]
    past: list[MyProjectItem]


# ── PRJ-06 coverage ──────────────────────────────────────────────────────────

class UpskillCandidate(CamelModel):
    """Current member who is below minLevel — candidate to upskill."""
    user_id: int
    name: str
    current_score: int | None = None
    score_source: str | None = None   # MANAGER | SELF


class BringInCandidate(CamelModel):
    """Non-member who already meets the gap — candidate to bring in."""
    user_id: int
    name: str
    current_score: int | None = None
    score_source: str | None = None


class RequirementCoverage(CamelModel):
    id: int
    skillset_id: int
    skill: str
    min_level: int
    met_count: int                   # current members whose effective score >= minLevel
    total_members: int               # total current members
    status: str                      # GREEN | AMBER | RED
    upskill_candidates: list[UpskillCandidate] = []
    bring_in_candidates: list[BringInCandidate] = []


class CoverageSummary(CamelModel):
    total: int
    green: int
    amber: int
    red: int


class CoverageResponse(CamelModel):
    project_id: int
    requirements: list[RequirementCoverage]
    summary: CoverageSummary
