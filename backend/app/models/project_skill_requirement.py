"""ProjectSkillRequirement — required skillset + min level (no dup per project, app)."""
from sqlalchemy import BigInteger, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class ProjectSkillRequirement(IdMixin, TimestampMixin, Base):
    __tablename__ = "project_skill_requirements"

    project_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    skillset_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    min_level: Mapped[int] = mapped_column(Integer, nullable=False)  # 1-5
