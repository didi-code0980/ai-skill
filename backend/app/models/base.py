"""Declarative base + shared timestamp/soft-delete mixins.

Conventions (apply to every model):
- BIGINT autoincrement `id` PK.
- `created_at` / `updated_at` DATETIME NOT NULL on every table (TimestampMixin).
- Soft-delete tables add nullable `deleted_at` (SoftDeleteMixin).
- Logical FKs only: reference columns are plain BigInteger — NO DB-level FOREIGN KEY.
- Status/role/type fields are String(...) validated by Pydantic enums, never SQL ENUM.
"""
from datetime import datetime

from sqlalchemy import BigInteger, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class IdMixin:
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        nullable=False, server_default=func.now(), onupdate=func.now()
    )


class SoftDeleteMixin(TimestampMixin):
    deleted_at: Mapped[datetime | None] = mapped_column(nullable=True, index=True, default=None)
