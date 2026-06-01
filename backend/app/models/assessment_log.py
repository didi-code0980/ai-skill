"""AssessmentLog — append-only score-change history (feeds trend/attrition)."""
from datetime import datetime

from sqlalchemy import BigInteger, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AssessmentLog(IdMixin, TimestampMixin, Base):
    __tablename__ = "assessment_logs"

    assessment_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    changed_by: Mapped[int] = mapped_column(BigInteger, nullable=False)
    old_self_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    new_self_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    old_manager_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    new_manager_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    changed_at: Mapped[datetime] = mapped_column(nullable=False, index=True)
