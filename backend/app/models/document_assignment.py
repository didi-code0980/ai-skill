"""DocumentAssignment — a document assigned to a user (no auto skill-score update)."""
from datetime import date, datetime

from sqlalchemy import BigInteger, Date, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class DocumentAssignment(IdMixin, TimestampMixin, Base):
    __tablename__ = "document_assignments"

    document_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    assigned_by: Mapped[int] = mapped_column(BigInteger, nullable=False)
    deadline: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="NOT_STARTED", index=True
    )  # NOT_STARTED/IN_PROGRESS/COMPLETED/CANCELLED
    assigned_at: Mapped[datetime] = mapped_column(nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)
