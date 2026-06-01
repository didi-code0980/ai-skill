"""AiTeamFormation — side-by-side team configuration options for a project."""
from datetime import datetime

from sqlalchemy import JSON, BigInteger, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiTeamFormation(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_team_formations"

    project_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    requested_by: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    team_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    configurations: Mapped[list | None] = mapped_column(JSON, nullable=True)
    selected_config_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    generated_at: Mapped[datetime | None] = mapped_column(nullable=True)
