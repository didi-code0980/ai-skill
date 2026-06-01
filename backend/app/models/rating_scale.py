"""RatingScale — the 1..5 skill levels (Beginner..Expert), editable labels."""
from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class RatingScale(IdMixin, TimestampMixin, Base):
    __tablename__ = "rating_scale"

    level: Mapped[int] = mapped_column(Integer, nullable=False, index=True)  # 1-5
    label: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
