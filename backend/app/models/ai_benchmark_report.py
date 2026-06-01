"""AiBenchmarkReport — market benchmarking run; compare runs side-by-side."""
from datetime import datetime

from sqlalchemy import JSON, BigInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiBenchmarkReport(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_benchmark_reports"

    requested_by: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    scope_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    scope_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True, index=True)
    position_benchmarked: Mapped[str | None] = mapped_column(Text, nullable=True)
    market_context: Mapped[str | None] = mapped_column(Text, nullable=True)
    overall_verdict: Mapped[str | None] = mapped_column(Text, nullable=True)
    hiring_recommendation: Mapped[str | None] = mapped_column(Text, nullable=True)
    results: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    previous_report_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True, index=True)
    generated_at: Mapped[datetime | None] = mapped_column(nullable=True)
