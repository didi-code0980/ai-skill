"""SKL taxonomy response bodies. Shapes follow API_CONTRACT.md §3.

`status` is derived (ACTIVE when alive, DELETED when soft-deleted) — taxonomy tables
have no status column, only `deleted_at`. `levelDescriptions` is a 5-string array on the
wire (stored as a {"1".."5"} JSON dict).
"""
from app.schemas.common import CamelModel


class SkillsetResponse(CamelModel):
    id: int
    code: str  # "S1" (display)
    name: str
    description: str | None = None
    department_id: int
    level_descriptions: list[str] = []
    status: str = "ACTIVE"


class DepartmentResponse(CamelModel):
    id: int
    code: str  # "D1"
    name: str
    description: str | None = None
    career_id: int
    status: str = "ACTIVE"
    skillsets: list[SkillsetResponse] = []


class CareerResponse(CamelModel):
    id: int
    code: str  # "C1"
    name: str
    description: str | None = None
    status: str = "ACTIVE"
    departments: list[DepartmentResponse] = []


class ImportRowError(CamelModel):
    row: int
    reason: str


class ImportSummaryResponse(CamelModel):
    created: int = 0
    updated: int = 0
    skipped: int = 0
    errors: list[ImportRowError] = []
    auto_created_careers: int = 0
    auto_created_departments: int = 0
