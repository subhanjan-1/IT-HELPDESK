import json
import logging

from fastapi import (
    APIRouter,
    Depends,
    Form,
    HTTPException,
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

from src.agent.helpdesk_agent import helpdesk_agent
from src.tools.tickets_tools import create_ticket_tool
from src.routes.user import get_current_user
from src.helper.rag_sources_ext import extract_rag_sources
from src.guardrails.llm_guardrails import (
    MAX_QUERY_WORDS,
    contains_source_code,
    contains_sensitive_information,
    is_query_valid,
)


router = APIRouter(
    prefix="/chat",
    tags=["Chat"],
)

logger = logging.getLogger(__name__)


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


# Send message and receive unified AI agent response
@router.post(
    "/sessions/{session_id}/messages",
    response_model=ChatMessageResponse,
)
def create_message(
    session_id: int,
    chat_content: str = Form(...),
    current_draft: str | None = Form(None),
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

    # Run deterministic checks before loading history, parsing ticket drafts,
    # or calling the agent (which can call the LLM and RAG tools).
    query_is_valid = is_query_valid(question)
    has_sensitive_information = contains_sensitive_information(question)
    has_source_code = contains_source_code(question)

    guardrail_message = None
    blocked_input_summary = None
    if has_sensitive_information:
        blocked_input_summary = (
            "Message containing private contact or access details omitted."
        )
        guardrail_message = (
            "Please remove any phone number, password, access token, API key, or "
            "connection details, then send your IT question again."
        )
    elif not query_is_valid:
        if not question:
            blocked_input_summary = "Empty message blocked by input guardrail."
            guardrail_message = (
                "Please enter a message so I can help with your IT request."
            )
        else:
            blocked_input_summary = (
                f"Message blocked because it exceeded {MAX_QUERY_WORDS} words."
            )
            guardrail_message = (
                f"Your message is too long. Please keep it to "
                f"{MAX_QUERY_WORDS} words or fewer."
            )
    elif has_source_code:
        blocked_input_summary = "I sent a code snippet."
        guardrail_message = (
            "I can help troubleshoot the IT issue. Please tell me which app or "
            "device is affected, what you were trying to do, and what happened."
        )

    if guardrail_message is not None:
        try:
            user_message = repository.create_chat(
                session_id=session_id,
                user_id=current_user.id,
                # Keep blocked content out of stored history so it cannot be
                # sent to the LLM as context in a later turn.
                content=blocked_input_summary,
                role=ChatRole.USER,
            )
            ai_message = repository.create_chat(
                session_id=session_id,
                user_id=current_user.id,
                content=guardrail_message,
                role=ChatRole.AI,
            )
        except Exception:
            db.rollback()
            logger.exception(
                "Failed to save guardrail response for session %s",
                session_id,
            )
            raise HTTPException(
                status_code=500,
                detail="Failed to save chat response",
            )

        return ChatMessageResponse(
            # Echo the user's original input in this response, while keeping
            # only the safe placeholder in persisted chat history.
            user_message=ChatResponse.model_validate(user_message).model_copy(
                update={"chat_content": question}
            ),
            ai_message=ChatResponse.model_validate(ai_message),
            sources=[],
            pending_ticket=None,
            ticket_offered=False,
            draft_action="none",
            ticket=None,
        )

    # 2. Parse optional authoritative ticket draft from frontend
    draft_context = None
    if current_draft:
        try:
            parsed = json.loads(current_draft)
            draft_context = PendingTicketProposal.model_validate(parsed)
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Invalid current_draft format",
            )

    # 3. Load previous conversation history
    history = []
    for chat in sorted(session.chats, key=lambda item: item.id):
        # Exclude any older sensitive or code-like messages as well, so content
        # sent before these guardrails cannot re-enter the model as history.
        if (
            contains_sensitive_information(chat.chat_content)
            or contains_source_code(chat.chat_content)
        ):
            continue

        history.append(
            {
                "role": ("user" if chat.role == ChatRole.USER else "assistant"),
                "content": chat.chat_content,
            }
        )

    # 4. Save employee message
    try:
        user_message = repository.create_chat(
            session_id=session_id,
            user_id=current_user.id,
            content=question,
            role=ChatRole.USER,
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
        raise

    # 5. Invoke the single unified agent
    user_turn_content = question
    if draft_context is not None:
        user_turn_content = (
            f"{question}\n\n"
            f"[Active Ticket Draft (authoritative current form values)]:\n"
            f"{json.dumps(draft_context.model_dump())}"
        )

    try:
        result = helpdesk_agent.invoke(
            {
                "messages": history
                + [
                    {
                        "role": "user",
                        "content": user_turn_content,
                    }
                ]
            }
        )

        structured = result.get("structured_response")
        sources = extract_rag_sources(result.get("messages", []))

        draft_action = "none"
        ticket = None

        if structured is not None:
            answer = (structured.answer or "").strip()
            draft_action = structured.draft_action
            pending_ticket = structured.pending_ticket
            ticket_offered = (
                bool(structured.ticket_offered)
                and pending_ticket is None
                and draft_action == "none"
            )
        else:
            answer = result["messages"][-1].text
            pending_ticket = None
            ticket_offered = False

        if draft_action == "submit" and draft_context is not None:
            ticket_result = create_ticket_tool.invoke(
                {
                    "title": draft_context.title.strip(),
                    "description": draft_context.description.strip(),
                    "category": draft_context.category,
                    "user_id": current_user.id,
                }
            )
            if not ticket_result.get("success"):
                raise RuntimeError("Ticket creation was unsuccessful")

            ticket = ticket_result["data"]
            pending_ticket = None
            ticket_offered = False
            answer = (
                "Your support ticket has been created successfully!\n\n"
                f"**Ticket ID:** #{ticket['ticket_id']}\n"
                f"**Title:** {ticket['title']}\n"
                f"**Category:** {ticket['category']}\n"
                f"**Priority:** {ticket['priority']}\n"
                f"**Status:** {ticket['status']}"
            )
        elif draft_action == "cancel":
            pending_ticket = None
            ticket_offered = False

        if not answer:
            raise ValueError("AI returned an empty response")

    except Exception:
        logger.exception(
            "AI response generation failed for session %s",
            session_id,
        )
        raise HTTPException(
            status_code=503,
            detail="AI assistant is temporarily unavailable",
        )

    # 6. Save AI response with authentic RAG sources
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

    # 7. Return structured response
    return ChatMessageResponse(
        user_message=ChatResponse.model_validate(user_message),
        ai_message=ChatResponse.model_validate(ai_message),
        sources=sources,
        pending_ticket=pending_ticket,
        ticket_offered=ticket_offered,
        draft_action=draft_action,
        ticket=ticket,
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
