import base64
import logging
import re
import ast
import json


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
    ChatMessageResponse,
    PendingTicketProposal,
    TicketConfirmRequest,
    TicketConfirmResponse,
)

from src.agent.helpdesk_agent import (
    helpdesk_agent,
    prepare_ticket_details,
    prepare_ticket_draft,
)

from src.tools.tickets_tools import create_ticket_tool
from src.routes.user import get_current_user
from src.helper.rag_sources_ext import extract_rag_sources

from src.helper.azure_doc_upload import (
    upload_document,
    delete_document,
)

from langchain_core.messages import ToolMessage

from src.schemas.chat_schema import ChatSource


router = APIRouter(
    prefix="/chat",
    tags=["Chat"],
)

logger = logging.getLogger(__name__)

MAX_IMAGE_SIZE = 5 * 1024 * 1024

TICKET_REQUEST_PATTERN = re.compile(
    r"\b(create|make|raise|open|submit|log|file)\s+(a\s+|an\s+|the\s+|me\s+a\s+)?(support\s+)?ticket\b",
    re.IGNORECASE,
)


# Create chat session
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


# Get logged-in user's chat sessions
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


# Get a specific chat session with messages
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


# Send message and receive AI response
@router.post(
    "/sessions/{session_id}/messages",
    response_model=ChatMessageResponse,
)
def create_message(
    session_id: int,
    chat_content: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    repository = ChatRepository(db)

    # 1. Verify session ownership
    session = repository.get_session(
        session_id,
        current_user.id,
    )

    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Chat session not found",
        )

    question = chat_content.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty",
        )

    # 2. Load previous conversation history
    history = []

    for chat in sorted(session.chats, key=lambda item: item.id):
        history.append(
            {
                "role": ("user" if chat.role == ChatRole.USER else "assistant"),
                "content": chat.chat_content,
            }
        )

    # 3. Check whether previous AI message offered or drafted a ticket
    ticket_pending = False
    ticket_draft_pending = False

    if history and history[-1]["role"] == "assistant":
        last_answer = history[-1]["content"].strip()

        ticket_pending = last_answer.endswith(
            "Would you like me to create a support ticket?"
        )
        ticket_draft_pending = last_answer.endswith(
            "click **Send** to create it."
        )

    upload_result = None
    image_content = None

    try:

        # 4. Validate and prepare optional screenshot
        if file is not None:

            mime_type = file.content_type

            if mime_type not in {"image/png", "image/jpeg"}:
                raise HTTPException(
                    status_code=400,
                    detail="Only PNG and JPEG screenshots are supported",
                )

            image_bytes = file.file.read(MAX_IMAGE_SIZE + 1)

            if not image_bytes:
                raise HTTPException(
                    status_code=400,
                    detail="Uploaded screenshot is empty",
                )

            if len(image_bytes) > MAX_IMAGE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail="Screenshot must not exceed 5 MB",
                )

            # Validate actual image format
            is_png = image_bytes.startswith(b"\x89PNG\r\n\x1a\n")

            is_jpeg = image_bytes.startswith(b"\xff\xd8\xff")

            if (mime_type == "image/png" and not is_png) or (
                mime_type == "image/jpeg" and not is_jpeg
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid screenshot format",
                )

            # Restore pointer before Azure upload
            file.file.seek(0)

            # Upload screenshot to Azure
            upload_result = upload_document(file)

            # Prepare image for Gemini
            encoded_image = base64.b64encode(image_bytes).decode("utf-8")

            image_content = {
                "type": "image_url",
                "image_url": {"url": (f"data:{mime_type};base64,{encoded_image}")},
            }

        # 5. Save employee message
        user_message = repository.create_chat(
            session_id=session_id,
            user_id=current_user.id,
            content=question,
            role=ChatRole.USER,
            doc_link=(upload_result["hosted_url"] if upload_result else None),
        )

        # Auto-name new conversations from the first user message
        if not history and session.title.strip().lower() in {
            "new conversation",
            "new chat",
            "",
        }:
            session.title = (
                f"{question[:47].rstrip()}..."
                if len(question) > 50
                else question
            )
            db.commit()

    except Exception:

        db.rollback()

        if upload_result is not None:
            try:
                delete_document(upload_result["blob_name"])
            except Exception:
                logger.exception("Failed to clean up uploaded screenshot")

        raise

    finally:
        if file is not None:
            file.file.close()

    answer = None
    sources = []
    pending_ticket = None
    # 6. Handle pending ticket approval (offer -> show draft; draft -> create ticket)
    if ticket_pending or ticket_draft_pending:

        try:
            decision = prepare_ticket_details(
                history=history,
                question=question,
            )

        except Exception:

            logger.exception("Ticket approval processing failed")

            raise HTTPException(
                status_code=503,
                detail="Unable to process ticket confirmation",
            )

        if decision.approved:

            # Check that Gemini extracted enough information
            if not all(
                [
                    decision.title,
                    decision.description,
                    decision.category,
                ]
            ):

                answer = (
                    "I can create a ticket, but I need "
                    "more details about your IT issue. "
                    "Please describe the problem."
                )

            elif ticket_draft_pending:
                try:
                    ticket_result = create_ticket_tool.invoke(
                        {
                            "title": decision.title.strip(),
                            "description": decision.description.strip(),
                            "category": decision.category,
                            "user_id": current_user.id,
                        }
                    )

                    if not ticket_result.get("success"):
                        raise RuntimeError("Ticket creation was unsuccessful")

                    ticket = ticket_result["data"]

                    answer = (
                        "Your support ticket has been created successfully!\n\n"
                        f"**Ticket ID:** #{ticket['ticket_id']}\n"
                        f"**Title:** {ticket['title']}\n"
                        f"**Category:** {ticket['category']}\n"
                        f"**Priority:** {ticket['priority']}\n"
                        f"**Status:** {ticket['status']}"
                    )
                except Exception:
                    logger.exception(
                        "Ticket creation failed for user %s",
                        current_user.id,
                    )
                    raise HTTPException(
                        status_code=503,
                        detail="Unable to create support ticket",
                    )

            else:
                pending_ticket = PendingTicketProposal(
                    title=decision.title[:255],
                    description=decision.description[:1000],
                    category=decision.category,
                )
                answer = (
                    "Sure! Here is the support ticket draft based on our conversation. "
                    "Please review or edit the details below and click **Send** to create it."
                )

    # 9. Normal Gemini conversation
    if answer is None:

        try:

            # Prepare employee message for Gemini
            user_content = [
                {
                    "type": "text",
                    "text": question,
                }
            ]

            # Include screenshot when provided
            if image_content is not None:
                user_content.append(image_content)

            # Invoke existing RAG agent
            result = helpdesk_agent.invoke(
                {
                    "messages": history
                    + [
                        {
                            "role": "user",
                            "content": user_content,
                        }
                    ]
                }
            )

            answer = result["messages"][-1].text
            sources = extract_rag_sources(result["messages"])

            if not answer:
                raise ValueError("AI returned an empty response")

            if TICKET_REQUEST_PATTERN.search(question):
                try:
                    draft = prepare_ticket_draft(
                        history=history,
                        latest_message=question,
                    )
                    pending_ticket = PendingTicketProposal(
                        title=draft.title[:255],
                        description=draft.description[:1000],
                        category=draft.category,
                    )
                except Exception:
                    logger.exception(
                        "Failed to prepare pending ticket draft for session %s",
                        session_id,
                    )

        except Exception:

            logger.exception(
                "AI response generation failed for session %s",
                session_id,
            )

            raise HTTPException(
                status_code=503,
                detail="AI assistant is temporarily unavailable",
            )

    # 10. Save AI response
    try:

        ai_message = repository.create_chat(
            session_id=session_id,
            user_id=current_user.id,
            content=answer,
            role=ChatRole.AI,
            sources=[source.model_dump() for source in sources],
        )

    except Exception:

        db.rollback()

        logger.exception(
            "Failed to save AI response for session %s",
            session_id,
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to save AI response",
        )

    # 11. Return both messages
    return ChatMessageResponse(
        user_message=ChatResponse.model_validate(user_message),
        ai_message=ChatResponse.model_validate(ai_message),
        sources=sources,
        pending_ticket=pending_ticket,
    )


# Human-in-the-loop: confirm & invoke create_ticket_tool
@router.post(
    "/sessions/{session_id}/confirm-ticket",
    response_model=TicketConfirmResponse,
)
def confirm_ticket(
    session_id: int,
    data: TicketConfirmRequest,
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

    try:
        ticket_result = create_ticket_tool.invoke(
            {
                "title": data.title.strip(),
                "description": data.description.strip(),
                "category": data.category,
                "user_id": current_user.id,
                "image_url": data.image_url.strip() if data.image_url else None,
                "image_urls": data.image_urls,
            }
        )

        if not ticket_result.get("success"):
            raise RuntimeError("Ticket creation was unsuccessful")

        ticket = ticket_result["data"]

        answer = (
            "Your support ticket has been created successfully!\n\n"
            f"**Ticket ID:** #{ticket['ticket_id']}\n"
            f"**Title:** {ticket['title']}\n"
            f"**Category:** {ticket['category']}\n"
            f"**Priority:** {ticket['priority']}\n"
            f"**Status:** {ticket['status']}"
        )

        ai_message = repository.create_chat(
            session_id=session_id,
            user_id=current_user.id,
            content=answer,
            role=ChatRole.AI,
            sources=[],
        )
    except Exception:
        db.rollback()
        logger.exception(
            "Human-confirmed ticket creation failed for session %s",
            session_id,
        )
        raise HTTPException(
            status_code=503,
            detail="Unable to create support ticket",
        )

    return TicketConfirmResponse(
        ai_message=ChatResponse.model_validate(ai_message),
        ticket=ticket,
    )


# Delete chat session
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
