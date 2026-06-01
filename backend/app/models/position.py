"""Position — job title with JSON required_skills [{skillsetId, minLevel}]."""
from sqlalchemy import JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class Position(IdMixin, TimestampMixin, Base):
    __tablename__ = "positions"

    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    # list of {"skillsetId": int, "minLevel": int}; drives gap analysis & matching.
    required_skills: Mapped[list | None] = mapped_column(JSON, nullable=True)
