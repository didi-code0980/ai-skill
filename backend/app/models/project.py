"""Project — staffing target with skill requirements (soft-delete)."""
from datetime import date

from sqlalchemy import BigInteger, Date, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, SoftDeleteMixin


class Project(IdMixin, SoftDeleteMixin, Base):
    __tablename__ = "projects"

    name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    customer: Mapped[str | None] = mapped_column(String(200), nullable=True)  # free text
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)  # >= start_date (app)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="PLANNING", index=True
    )  # PLANNING/ACTIVE/CLOSED/ARCHIVED
    created_by: Mapped[int] = mapped_column(BigInteger, nullable=False)
