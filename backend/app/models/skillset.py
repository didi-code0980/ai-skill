"""Skillset — leaf of the taxonomy (soft-delete). 5 level_descriptions (JSON, app-required)."""
from sqlalchemy import JSON, BigInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, SoftDeleteMixin


class Skillset(IdMixin, SoftDeleteMixin, Base):
    __tablename__ = "skillsets"

    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    department_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    # {"1": "...", "2": "...", ..., "5": "..."} — all 5 entries required (app-validated).
    level_descriptions: Mapped[dict] = mapped_column(JSON, nullable=False)
