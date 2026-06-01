"""ProjectMember — user allocated to a project (out_date = soft remove)."""
from datetime import date

from sqlalchemy import BigInteger, Boolean, Date, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class ProjectMember(IdMixin, TimestampMixin, Base):
    __tablename__ = "project_members"

    project_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    project_role: Mapped[str | None] = mapped_column(String(100), nullable=True)  # free text
    join_date: Mapped[date] = mapped_column(Date, nullable=False)
    out_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)  # soft remove
    ai_matched: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
