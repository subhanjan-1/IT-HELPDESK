from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
)
from sqlalchemy.orm import Session
 
from src.config.db_config import get_db
from src.models.user_model import User
from src.models.chat_model import ChatRole
from src.repositories.chat_repository import ChatRepository
from src.schemas.chat_schema import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionDetail,
    ChatResponse,
)
from src.routes.user import get_current_user
from src.helper.azure_doc_upload import (
    upload_document,
    delete_document,
)
 
 
router = APIRouter(
    prefix="/chat",
    tags=["Chat"],
)
 
 
@router.post(
    "/sessions",
    response_model=ChatSessionResponse,
)
def create_session(
    data: ChatSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    repository = ChatRepository(db)
 
    return repository.create_session(
        title=data.title,
        user_id=current_user.id,
    )
 
 
@router.get(
    "/sessions",
    response_model=list[ChatSessionResponse],
)
def get_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    repository = ChatRepository(db)
 
    return repository.get_sessions(current_user.id)
 
 
@router.get(
    "/sessions/{session_id}",
    response_model=ChatSessionDetail,
)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    repository = ChatRepository(db)
 
    session = repository.get_session(
        session_id,
        current_user.id,
    )
 
    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Chat session not found",
        )
 
    return session
 
 
@router.post(
    "/sessions/{session_id}/messages",
    response_model=ChatResponse,
)
def create_message(
    session_id: int,
    chat_content: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    repository = ChatRepository(db)
 
    session = repository.get_session(
        session_id,
        current_user.id,
    )
 
    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Chat session not found",
        )
 
    upload_result = None
 
    try:
        if file is not None:
            upload_result = upload_document(file)
 
        return repository.create_chat(
            session_id=session_id,
            user_id=current_user.id,
            content=chat_content,
            role=ChatRole.USER,
            doc_link=(
                upload_result["hosted_url"]
                if upload_result
                else None
            ),
        )
 
    except Exception:
        db.rollback()
 
        if upload_result is not None:
            try:
                delete_document(upload_result["blob_name"])
            except Exception:
                pass
 
        raise
 
    finally:
        if file is not None:
            file.file.close()
 
 
@router.delete("/sessions/{session_id}")
def delete_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    repository = ChatRepository(db)
 
    session = repository.get_session(
        session_id,
        current_user.id,
    )
 
    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Chat session not found",
        )
 
    repository.delete_session(session)
 
    return {
        "success": True,
        "message": "Chat session deleted successfully",
    }