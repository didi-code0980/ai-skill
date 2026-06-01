"""Profile response bodies (AUT-09 assessment history, AUT-10 my-team public view).

The team view is deliberately public: teammate cards never carry phone, email, or
manager scores (privacy boundary, AUT-10).
"""
from datetime import datetime

from app.schemas.common import CamelModel


class AssessmentHistoryResponse(CamelModel):
    id: int
    skillset_id: int
    skill: str
    department: str | None = None
    self_score: int | None = None
    manager_score: int | None = None
    score: int | None = None  # COALESCE(manager, self)
    score_source: str | None = None  # MANAGER / SELF
    manager_note: str | None = None
    assessed_at: datetime | None = None


class TopSkillResponse(CamelModel):
    skill: str
    score: int  # SELF score only (public view)


class TeammateResponse(CamelModel):
    id: int
    code: str
    name: str
    initials: str
    position: str | None = None
    top_skills: list[TopSkillResponse] = []
    # No phone / email / manager scores — privacy boundary.


class MyTeamSummary(CamelModel):
    id: int
    code: str
    name: str
    manager_id: int
    manager_name: str | None = None


class MyTeamResponse(CamelModel):
    team: MyTeamSummary | None = None  # None = not assigned to a team yet
    members: list[TeammateResponse] = []
