from datetime import datetime, timezone
 
from sqlalchemy import String, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from src.config.db_config import Base
 
 
class Document(Base):
    __tablename__ = "documents"
 
    document_id: Mapped[int] = mapped_column(
        primary_key=True,
        autoincrement=True,
    )
 
    document_name: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
    )
 
    document_description: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )
 
    document_blob_name: Mapped[str | None] = mapped_column(
        String(255),
        unique=True,
        nullable=True,
    )
 
    document_hosted_url: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )
 
    document_size: Mapped[int | None] = mapped_column(
        nullable=True,
    )
 
    document_container_name: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
 
    document_status: Mapped[str] = mapped_column(
        String(20),
        default="Processing",
        nullable=False,
    )
 
    uploaded_by: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
    )
 
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
 
    uploader = relationship("User")