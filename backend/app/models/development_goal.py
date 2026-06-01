"""DevelopmentGoal — target skill level for a user (target_level > current, app-checked)."""
from datetime import datetime

from sqlalchemy import BigInteger, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class DevelopmentGoal(IdMixin, TimestampMixin, Base):
    __tablename__ = "development_goals"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    skillset_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    target_level: Mapped[int] = mapped_column(Integer, nullable=False)
    current_level: Mapped[int | None] = mapped_column(Integer, nullable=True)
    note: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    suggested_by: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # NULL = self-set
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="IN_PROGRESS", index=True
    )  # IN_PROGRESS/COMPLETED/CANCELLED
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)
