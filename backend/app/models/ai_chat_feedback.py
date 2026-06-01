"""AiChatFeedback — feedback on a chat message; survives session soft-delete."""
from sqlalchemy import BigInteger, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiChatFeedback(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_chat_feedback"

    session_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    message_index: Mapped[int] = mapped_column(Integer, nullable=False)
    feedback_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    report_reason: Mapped[str | None] = mapped_column(String(100), nullable=True)
    report_detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
