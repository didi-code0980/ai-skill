"""AiLearningPath — revisitable generated learning path (bounded to library docs)."""
from datetime import datetime

from sqlalchemy import JSON, BigInteger
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiLearningPath(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_learning_paths"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    steps: Mapped[list | None] = mapped_column(JSON, nullable=True)
    generated_at: Mapped[datetime | None] = mapped_column(nullable=True)
