import logging
import shutil
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from src.config.db_config import get_db
from src.models.user_model import User
from src.repositories.document_repository import DocumentRepository
from src.routes.user import require_admin

from src.schemas.document_schema import (
    DocumentUploadRequest,
    DocumentResponse,
    UploadedByResponse,
)
from src.schemas.response_schema import ApiResponse

from src.helper.azure_doc_upload import (
    upload_document as upload_to_azure,
    delete_document as delete_from_azure,
)

from src.rag.ingestion import ingest_document
from src.rag.deletion import delete_document as delete_from_rag

router = APIRouter(
    prefix="/documents",
    tags=["Documents"],
)

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".txt"}
MAX_FILE_SIZE = 10 * 1024 * 1024
DOCS_DIR = Path(__file__).resolve().parents[2] / "docs"


def save_local_document_copy(
    file: UploadFile,
    document_id: int,
    filename: str,
) -> Path:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    local_path = DOCS_DIR / f"{document_id}_{filename}"

    file.file.seek(0)
    with local_path.open("wb") as local_file:
        shutil.copyfileobj(file.file, local_file)
    file.file.seek(0)

    return local_path


# Convert database document into API response
def build_document_response(document):
    return DocumentResponse(
        document_id=document.document_id,
        document_name=document.document_name,
        document_description=document.document_description,
        document_blob_name=document.document_blob_name,
        document_hosted_url=document.document_hosted_url,
        document_size=document.document_size,
        document_container_name=document.document_container_name,
        document_status=document.document_status,
        uploaded_by=UploadedByResponse(
            username=document.uploader.username,
            role=document.uploader.role,
        ),
        uploaded_at=document.uploaded_at,
    )


# Upload document
@router.post(
    "/upload",
    response_model=ApiResponse[DocumentResponse],
)
def upload_document(
    data: Annotated[DocumentUploadRequest, Form()],
    file: Annotated[UploadFile, File()],
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    filename = Path(file.filename or "").name

    if not filename:
        raise HTTPException(
            status_code=400,
            detail="Document filename is required",
        )

    if Path(filename).suffix.lower() not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and TXT files are supported",
        )

    # Read uploaded file
    file_bytes = file.file.read()

    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded document is empty",
        )

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Document must not exceed 10 MB",
        )

    # Validate file content
    if filename.lower().endswith(".pdf"):

        if not file_bytes.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file",
            )

    else:
        try:
            file_bytes.decode("utf-8-sig")

        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail="TXT file must use UTF-8 encoding",
            )

    repository = DocumentRepository(db)

    existing_document = repository.get_by_name(filename)

    if existing_document:
        raise HTTPException(
            status_code=409,
            detail="Document already exists",
        )

    # 1. Create document record in SQLite
    document = repository.create_document(
        document_name=filename,
        document_description=data.document_description,
        uploaded_by=admin.id,
    )

    try:
        # 2. Reset file stream for Azure upload
        file.file.seek(0)

        # 3. Upload original document to Azure Blob
        blob_result = upload_to_azure(file)

        # 4. Store Azure Blob details in SQLite
        repository.update_blob_details(
            document=document,
            blob_details=blob_result,
        )

        save_local_document_copy(
            file=file,
            document_id=document.document_id,
            filename=filename,
        )

        # 5. Automatically trigger RAG ingestion
        ingest_document(
            document_id=document.document_id,
            filename=filename,
            file_bytes=file_bytes,
        )

        # 6. Mark document as indexed
        repository.update_status(document, "Indexed")

    except Exception:
        db.rollback()

        logger.exception(
            "Document upload or indexing failed: %s",
            document.document_id,
        )

        repository.update_status(document, "Failed")

        raise HTTPException(
            status_code=500,
            detail="Document upload or indexing failed",
        )

    return ApiResponse(
        success=True,
        message="Document uploaded and indexed successfully",
        data=build_document_response(document),
    )


# Upload a document to Azure and save its details without RAG ingestion
@router.post(
    "/upload/blob",
    response_model=ApiResponse[DocumentResponse],
    summary="ADMIN - Upload document without indexing",
)
def upload_document_without_indexing(
    data: Annotated[DocumentUploadRequest, Form()],
    file: Annotated[UploadFile, File()],
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    filename = Path(file.filename or "").name

    if not filename:
        raise HTTPException(
            status_code=400,
            detail="Document filename is required",
        )

    repository = DocumentRepository(db)
    if repository.get_by_name(filename):
        raise HTTPException(
            status_code=409,
            detail="Document already exists",
        )

    document = repository.create_document(
        document_name=filename,
        document_description=data.document_description,
        uploaded_by=admin.id,
    )

    try:
        file.file.seek(0)
        blob_result = upload_to_azure(file)

        save_local_document_copy(
            file=file,
            document_id=document.document_id,
            filename=filename,
        )

        repository.update_blob_details(
            document=document,
            blob_details=blob_result,
        )
        repository.update_status(document, "Stored")

    except Exception:
        db.rollback()
        logger.exception(
            "Document upload to Azure failed: %s",
            document.document_id,
        )
        repository.update_status(document, "Failed")

        raise HTTPException(
            status_code=500,
            detail="Document upload failed",
        )

    return ApiResponse(
        success=True,
        message="Document uploaded to Azure and stored successfully",
        data=build_document_response(document),
    )


# Get all documents
@router.get(
    "",
    response_model=ApiResponse[list[DocumentResponse]],
)
def list_documents(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    documents = DocumentRepository(db).get_all()

    return ApiResponse(
        success=True,
        message="Documents fetched successfully",
        data=[build_document_response(document) for document in documents],
    )


# Get document by ID
@router.get(
    "/{document_id}",
    response_model=ApiResponse[DocumentResponse],
)
def get_document(
    document_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    document = DocumentRepository(db).get_by_id(document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    return ApiResponse(
        success=True,
        message="Document fetched successfully",
        data=build_document_response(document),
    )


# Delete document
@router.delete(
    "/{document_id}",
    response_model=ApiResponse[dict],
)
def remove_document(
    document_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    repository = DocumentRepository(db)

    document = repository.get_by_id(document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    try:
        # 1. Delete document vectors from ChromaDB
        delete_from_rag(document_id)

        # 2. Delete original document from Azure Blob
        if document.document_blob_name:
            delete_from_azure(document.document_blob_name)

        # 3. Delete document record from SQLite
        repository.delete_document(document)

    except Exception:
        db.rollback()

        logger.exception(
            "Document deletion failed: %s",
            document_id,
        )

        raise HTTPException(
            status_code=500,
            detail="Document deletion failed",
        )

    return ApiResponse(
        success=True,
        message="Document deleted successfully",
        data={"document_id": document_id},
    )
