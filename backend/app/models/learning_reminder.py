"""LearningReminder — drives the 48h reminder cooldown per (user, document)."""
from datetime import datetime

from sqlalchemy import BigInteger
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class LearningReminder(IdMixin, TimestampMixin, Base):
    __tablename__ = "learning_reminders"

    assignment_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    sent_by: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sent_at: Mapped[datetime] = mapped_column(nullable=False, index=True)
