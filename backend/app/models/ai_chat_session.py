"""AiChatSession — AI conversation (soft-delete); messages stored whole as JSON."""
from sqlalchemy import JSON, BigInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, SoftDeleteMixin


class AiChatSession(IdMixin, SoftDeleteMixin, Base):
    __tablename__ = "ai_chat_sessions"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    session_type: Mapped[str | None] = mapped_column(String(50), nullable=True, index=True)
    context: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    messages: Mapped[list | None] = mapped_column(JSON, nullable=True)
