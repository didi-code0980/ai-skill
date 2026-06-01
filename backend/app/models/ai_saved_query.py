"""AiSavedQuery — saved/re-runnable NL matrix query (AI-08, Phase 2)."""
from sqlalchemy import JSON, BigInteger, Boolean, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiSavedQuery(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_saved_queries"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    original_query: Mapped[str | None] = mapped_column(Text, nullable=True)
    interpreted_filters: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    is_shared: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
