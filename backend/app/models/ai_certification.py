"""AiCertification — uploaded cert with extracted skillsets + expiry awareness."""
from datetime import date

from sqlalchemy import JSON, BigInteger, Date, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin


class AiCertification(IdMixin, TimestampMixin, Base):
    __tablename__ = "ai_certifications"

    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    file_path: Mapped[str | None] = mapped_column(String(512), nullable=True)  # R2 key
    raw_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    cert_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    issuer: Mapped[str | None] = mapped_column(String(255), nullable=True)
    issue_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    extracted_skillsets: Mapped[list | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
