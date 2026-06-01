"""TeamMember — user membership in a team (one active team per user, app-enforced)."""
from datetime import date, datetime

from sqlalchemy import BigInteger, Date
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class TeamMember(IdMixin, TimestampMixin, Base):
    __tablename__ = "team_members"

    team_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    position_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    join_date: Mapped[date] = mapped_column(Date, nullable=False)
    left_at: Mapped[datetime | None] = mapped_column(nullable=True, index=True)  # soft leave
