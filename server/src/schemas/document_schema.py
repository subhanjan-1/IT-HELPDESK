from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DocumentUploadRequest(BaseModel):
    document_description: str = Field(
        min_length=3,
        max_length=500,
    )


class UploadedByResponse(BaseModel):
    username: str
    role: str


class DocumentResponse(BaseModel):
    document_id: int
    document_name: str
    document_description: str | None

    document_blob_name: str | None
    document_hosted_url: str | None
    document_size: int | None
    document_container_name: str | None

    document_status: Literal["Processing", "Indexed", "Stored", "Failed"]

    uploaded_by: UploadedByResponse
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)
