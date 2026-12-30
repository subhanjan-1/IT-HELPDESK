from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from sqlalchemy.orm import selectinload

from src.config.db_config import get_db
from src.helper.azure_doc_upload import upload_document
from src.models.user_model import User
from src.models.ticket_model import Ticket
from src.repositories.ticket_repository import TicketRepository
from src.routes.user import get_current_user, require_admin
from src.schemas.response_schema import ApiResponse
from src.schemas.ticket_schema import (
    TicketCreate,
    TicketCreateRequest,
    TicketHoldResponse,
    TicketLogResponse,
    TicketUpdate,
    TicketResponse,
    TicketStatsResponse,
)
from src.tools.tickets_tools import ticket_priority_decision


router = APIRouter(
    prefix="/tickets",
)

MAX_TICKET_IMAGE_SIZE = 1 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/webp"}


# USER: UPLOAD REFERENCE IMAGE (<= 1 MB) TO AZURE BLOB

@router.post(
    "/upload-image",
    response_model=ApiResponse[dict],
    status_code=status.HTTP_201_CREATED,
    summary="USER - Upload Ticket Reference Image (<= 1 MB)",
    tags=["User Tickets"],
)
def upload_ticket_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    mime_type = file.content_type
    if mime_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PNG, JPEG, and WEBP images are supported",
        )

    image_bytes = file.file.read(MAX_TICKET_IMAGE_SIZE + 1)
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image is empty",
        )

    if len(image_bytes) > MAX_TICKET_IMAGE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image must not exceed 1 MB",
        )

    is_png = image_bytes.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = image_bytes.startswith(b"\xff\xd8\xff")
    is_webp = image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP"

    if (
        (mime_type == "image/png" and not is_png)
        or (mime_type == "image/jpeg" and not is_jpeg)
        or (mime_type == "image/webp" and not is_webp)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file format",
        )

    file.file.seek(0)
    try:
        blob_result = upload_document(file)
    finally:
        file.file.close()

    return ApiResponse(
        success=True,
        message="Image uploaded successfully",
        data={
            "hosted_url": blob_result["hosted_url"],
            "blob_name": blob_result["blob_name"],
            "size_bytes": blob_result["size_bytes"],
        },
    )


# USER: CREATE TICKET

@router.post(
    "",
    response_model=ApiResponse[TicketResponse],
    status_code=status.HTTP_201_CREATED,
    summary="USER - Create Ticket",
    tags=["User Tickets"],
)
def create_ticket(
    data: TicketCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)
    ticket_data = TicketCreate(
        **ticket_priority_decision(
            title=data.title,
            description=data.description,
            category=data.category,
        ),
        image_url=data.image_url,
        image_urls=data.image_urls,
    )

    ticket = repository.create_ticket(
        data=ticket_data,
        user_id=current_user.id,
    )

    return ApiResponse(
        success=True,
        message="Ticket created successfully",
        data=TicketResponse.model_validate(ticket),
    )


# USER: VIEW MY TICKETS

@router.get(
    "/my",
    response_model=ApiResponse[list[TicketResponse]],
    summary="USER - View My Tickets",
    tags=["User Tickets"],
)
def get_my_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    tickets = repository.get_user_tickets(current_user.id)

    return ApiResponse(
        success=True,
        message="Tickets fetched successfully",
        data=[
            TicketResponse.model_validate(ticket)
            for ticket in tickets
        ],
    )


# USER: TRACK SPECIFIC TICKET

@router.get(
    "/my/{ticket_id}",
    response_model=ApiResponse[TicketResponse],
    summary="USER - Track Ticket Status",
    tags=["User Tickets"],
)
def track_ticket(
    ticket_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    ticket = repository.get_by_id(ticket_id)

    if ticket is None or ticket.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    return ApiResponse(
        success=True,
        message="Ticket details fetched successfully",
        data=TicketResponse.model_validate(ticket),
    )


# USER: RESPOND TO HOLD TICKET (MOVES BACK TO IN PROGRESS)

@router.patch(
    "/my/{ticket_id}/respond",
    response_model=ApiResponse[TicketResponse],
    summary="USER - Reply to Hold Ticket",
    tags=["User Tickets"],
)
def respond_to_hold_ticket(
    ticket_id: int,
    data: TicketHoldResponse,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    ticket = repository.get_by_id(ticket_id)

    if ticket is None or ticket.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    if ticket.status != "Hold":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only tickets on Hold can receive a reply",
        )

    updated_ticket = repository.respond_to_hold(
        ticket=ticket,
        response_text=data.response,
        image_url=data.image_url,
        image_urls=data.image_urls,
    )

    return ApiResponse(
        success=True,
        message="Reply submitted and ticket moved back to In Progress",
        data=TicketResponse.model_validate(updated_ticket),
    )


# ADMIN: VIEW ALL TICKETS AND FILTER

@router.get(
    "",
    response_model=ApiResponse[list[TicketResponse]],
    summary="ADMIN - View, Filter and Sort Tickets",
    tags=["Admin Tickets"],
)
def get_all_tickets(
    status_filter: Literal[
        "Open", "In Progress", "Hold", "Resolved", "Closed"
    ] | None = None,

    priority: Literal[
        "Low", "Medium", "High"
    ] | None = None,

    category: Literal[
        "Hardware", "Software", "Network", "Other"
    ] | None = None,

    raised_by: int | None = None,

    sort_by: Literal[
        "ticket_id",
        "status",
        "priority",
        "created_at",
    ] = "created_at",

    sort_order: Literal[
        "asc", "desc"
    ] = "desc",

    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    tickets = repository.get_all_tickets(
        status=status_filter,
        priority=priority,
        category=category,
        raised_by=raised_by,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    return ApiResponse(
        success=True,
        message="All tickets fetched successfully",
        data=[
            TicketResponse.model_validate(ticket)
            for ticket in tickets
        ],
    )

# ADMIN: TICKET DASHBOARD

@router.get(
    "/stats",
    response_model=ApiResponse[TicketStatsResponse],
    summary="ADMIN - Ticket Dashboard",
    tags=["Admin Tickets"],
)
def get_ticket_stats(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    stats = repository.get_ticket_stats()

    return ApiResponse(
        success=True,
        message="Ticket statistics fetched successfully",
        data=TicketStatsResponse(**stats),
    )


# ADMIN: UPDATE TICKET STATUS ONLY


@router.patch(
    "/{ticket_id}",
    response_model=ApiResponse[TicketResponse],
    summary="ADMIN - Update Ticket Status and Resolution",
    tags=["Admin Tickets"],
)
def update_ticket(
    ticket_id: int,
    data: TicketUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    ticket = repository.get_by_id(ticket_id)

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    updated_ticket = repository.update_ticket(
        ticket=ticket,
        data=data,
        changed_by=admin.id,
    )

    return ApiResponse(
        success=True,
        message="Ticket updated successfully",
        data=TicketResponse.model_validate(updated_ticket),
    )


# GET ALL STATUS LOGS FOR A TICKET (ADMIN OR OWNER)

@router.get(
    "/{ticket_id}/logs",
    response_model=ApiResponse[list[TicketLogResponse]],
    summary="Get Ticket Status Logs",
    tags=["Admin Tickets", "User Tickets"],
)
def get_ticket_logs(
    ticket_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    repository = TicketRepository(db)

    ticket = repository.get_by_id(ticket_id)

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    is_admin = getattr(current_user.role, "value", current_user.role) == "admin"
    if not is_admin and ticket.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view logs for this ticket",
        )

    logs = repository.get_ticket_logs(ticket_id)

    return ApiResponse(
        success=True,
        message="Ticket logs fetched successfully",
        data=[TicketLogResponse.model_validate(log) for log in logs],
    )
