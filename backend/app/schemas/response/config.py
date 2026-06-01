"""CFG core response bodies. Shapes follow API_CONTRACT.md §11."""
from app.schemas.common import CamelModel


class RequiredSkillResponse(CamelModel):
    skillset_id: int
    min_level: int


class PositionResponse(CamelModel):
    id: int
    code: str  # "POS-001" (display)
    title: str
    required_skills: list[RequiredSkillResponse] = []
    skill_count: int = 0


class RatingScaleResponse(CamelModel):
    level: int
    label: str
    description: str | None = None


class RoleResponse(CamelModel):
    role: str
    who: str
    description: str
    permissions: list[str] = []  # informational (brief CFG-01)


class PermissionMatrixResponse(CamelModel):
    """One feature row of the matrix (API_CONTRACT.md §11). ADMIN is always true."""

    feature: str
    user: bool
    manager: bool
    admin: bool = True
