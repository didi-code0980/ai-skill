"""SKL taxonomy request bodies (SKL-01..03). Admin-only writes."""
from pydantic import ConfigDict, Field

from app.schemas.common import CamelModel


class CareerRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=500)


class CareerUpdateRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=500)


class DepartmentRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    career_id: int
    description: str | None = Field(default=None, max_length=500)


class DepartmentUpdateRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    career_id: int | None = None
    description: str | None = Field(default=None, max_length=500)


class SkillsetRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    department_id: int
    # Exactly 5 level descriptions (SKL-03). Enforced here AND in the service.
    level_descriptions: list[str] = Field(min_length=5, max_length=5)
    description: str | None = Field(default=None, max_length=500)


class SkillsetUpdateRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    department_id: int | None = None
    level_descriptions: list[str] | None = Field(default=None, min_length=5, max_length=5)
    description: str | None = Field(default=None, max_length=500)
