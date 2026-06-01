"""AiJdAnalysis — JD analyzer output, persisted to avoid re-billing the LLM."""
from datetime import datetime

from sqlalchemy import JSON, BigInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiJdAnalysis(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_jd_analyses"

    created_by: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    project_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True, index=True)
    raw_input: Mapped[str | None] = mapped_column(Text, nullable=True)
    input_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    extracted_skills: Mapped[list | None] = mapped_column(JSON, nullable=True)
    suggested_positions: Mapped[list | None] = mapped_column(JSON, nullable=True)
    employee_matches: Mapped[list | None] = mapped_column(JSON, nullable=True)
    resource_gaps: Mapped[list | None] = mapped_column(JSON, nullable=True)
    ai_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    generated_at: Mapped[datetime | None] = mapped_column(nullable=True)
