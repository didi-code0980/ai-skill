"""AiAssessmentReview — AI quality-check of an assessment; issues keep dismissed state."""
from datetime import datetime

from sqlalchemy import JSON, BigInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiAssessmentReview(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_assessment_reviews"

    assessment_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    triggered_by: Mapped[int | None] = mapped_column(BigInteger, nullable=True, index=True)
    trigger_source: Mapped[str | None] = mapped_column(String(50), nullable=True)
    issues: Mapped[list | None] = mapped_column(JSON, nullable=True)
    overall_quality: Mapped[str | None] = mapped_column(String(20), nullable=True)
    generated_at: Mapped[datetime | None] = mapped_column(nullable=True)
