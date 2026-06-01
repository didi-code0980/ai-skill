"""SkillAssessment — one current row per (user, skillset), enforced in app.

History lives in assessment_logs; manager_score takes precedence over self_score.
"""
from datetime import datetime

from sqlalchemy import JSON, BigInteger, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class SkillAssessment(IdMixin, TimestampMixin, Base):
    __tablename__ = "skill_assessments"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    skillset_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    self_score: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1-5
    self_note: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    manager_score: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1-5
    manager_note: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    assessed_by: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # last reviewer
    assessed_at: Mapped[datetime | None] = mapped_column(nullable=True)
    assessment_ai_log: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # AI-05 log
    evidence_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
