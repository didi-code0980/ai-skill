"""NotificationRule — per-event enable + reminder cadence. Critical events ignore enabled."""
from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class NotificationRule(IdMixin, TimestampMixin, Base):
    __tablename__ = "notification_rules"

    event: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # one row per event
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reminder_interval_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
