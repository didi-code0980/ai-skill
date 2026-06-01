"""Document — learning material (PDF/LINK/VIDEO), soft-delete. PDFs stored in R2."""
from sqlalchemy import JSON, BigInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, SoftDeleteMixin


class Document(IdMixin, SoftDeleteMixin, Base):
    __tablename__ = "documents"

    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    type: Mapped[str] = mapped_column(String(10), nullable=False, index=True)  # PDF/LINK/VIDEO
    url: Mapped[str | None] = mapped_column(String(1024), nullable=True)  # for LINK/VIDEO
    file_path: Mapped[str | None] = mapped_column(String(512), nullable=True)  # R2 key for PDF
    skillset_tags: Mapped[list | None] = mapped_column(JSON, nullable=True)  # list of skillset ids
    ai_tag_suggestions: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # AI-04
    created_by: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
