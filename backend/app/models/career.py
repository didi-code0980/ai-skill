"""Career — top of the taxonomy (soft-delete). Name uniqueness enforced in app."""
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, SoftDeleteMixin


class Career(IdMixin, SoftDeleteMixin, Base):
    __tablename__ = "careers"

    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
