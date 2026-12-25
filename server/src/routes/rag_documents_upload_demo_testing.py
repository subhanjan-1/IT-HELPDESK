# this file is just the example file its is not a fully functionality for uploading the files
# just for testing if the rag part is working for document ingetion throught file sum=bmission from frontend

import uuid
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException

from src.models.user_model import User
from src.routes.user import require_admin
from src.rag.ingestion import ingest_document
from src.rag.deletion import delete_document
from src.schemas.response_schema import ApiResponse

router = APIRouter(prefix="/documents", tags=["Documents"])


# Temporary ID for demonstrating RAG integration


@router.post("/upload")
def upload_document(file: UploadFile = File(...), admin: User = Depends(require_admin)):

    # Read uploaded document
    file_bytes = file.file.read()

    # Validate file type
    if not file.filename.lower().endswith((".pdf", ".txt")):
        raise HTTPException(
            status_code=400, detail="Only PDF and TXT files are supported"
        )
    DEMO_DOCUMENT_ID =uuid.uuid4().hex[:3]
    # Call RAG ingestion
    result = ingest_document(
        document_id=DEMO_DOCUMENT_ID, filename=file.filename, file_bytes=file_bytes
    )

    return ApiResponse(
        success=True, message="Document uploaded and indexed successfully", data=result
    )


@router.delete("/{document_id}")
def remove_document(document_id: int, admin: User = Depends(require_admin)):

    # Call RAG deletion
    result = delete_document(document_id)

    return ApiResponse(
        success=True, message="Document vectors deleted successfully", data=result
    )
