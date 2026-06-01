"""MemberNote — append-only manager note about a team member (member can't read)."""
from sqlalchemy import BigInteger, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class MemberNote(IdMixin, TimestampMixin, Base):
    __tablename__ = "member_notes"

    team_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)  # subject
    manager_id: Mapped[int] = mapped_column(BigInteger, nullable=False)  # author
    content: Mapped[str] = mapped_column(Text, nullable=False)  # never edited/deleted
