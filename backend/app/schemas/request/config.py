"""CFG core request bodies (CFG-02 permissions, CFG-03 positions, CFG-04 rating scale)."""
from pydantic import ConfigDict, Field, model_validator

from app.schemas.common import CamelModel


class RequiredSkillItem(CamelModel):
    skillset_id: int
    min_level: int = Field(ge=1, le=5)


class PositionRequest(CamelModel):
    # `title` is the contract field (§11); the brief/CFG doc use `name` — accepted as an alias.
    title: str = Field(min_length=1, max_length=150)
    required_skills: list[RequiredSkillItem] = []

    @model_validator(mode="before")
    @classmethod
    def _accept_name_alias(cls, data):
        if isinstance(data, dict) and "title" not in data and "name" in data:
            data = {**data, "title": data["name"]}
        return data


class RatingScaleItem(CamelModel):
    level: int = Field(ge=1, le=5)
    label: str = Field(min_length=1, max_length=50)
    description: str | None = Field(default=None, max_length=500)


class RatingScaleUpdateRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    levels: list[RatingScaleItem]


class PermissionToggleItem(CamelModel):
    feature: str = Field(min_length=1, max_length=100)
    role: str  # MANAGER | USER (ADMIN is always-on, not stored)
    enabled: bool


class PermissionUpdateRequest(CamelModel):
    model_config = ConfigDict(extra="forbid")

    items: list[PermissionToggleItem]
