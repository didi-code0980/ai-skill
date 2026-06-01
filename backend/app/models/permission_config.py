"""PermissionConfig — per-role feature toggles. (role, feature) uniqueness in app."""
from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class PermissionConfig(IdMixin, TimestampMixin, Base):
    __tablename__ = "permission_config"

    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    feature: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
