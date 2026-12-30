from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.orm import selectinload

from src.config.db_config import get_db
from src.models.user_model import User
from src.models.ticket_model import Ticket
from src.repositories.ticket_repository import TicketRepository
from src.routes.user import get_current_user, require_admin
from src.schemas.response_schema import ApiResponse
from src.schemas.ticket_schema import (
    TicketCreate,
    TicketCreateRequest,
    TicketUpdate,
    TicketResponse,
    TicketStatsResponse,
)
from src.tools.tickets_tools import ticket_priority_decision


router = APIRouter(
    prefix="/tickets",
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
        )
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


# ADMIN: VIEW ALL TICKETS AND FILTER

@router.get(
    "",
    response_model=ApiResponse[list[TicketResponse]],
    summary="ADMIN - View, Filter and Sort Tickets",
    tags=["Admin Tickets"],
)
def get_all_tickets(
    status_filter: Literal[
        "Open", "In Progress", "Resolved", "Closed"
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
    summary="ADMIN - Update Ticket Status",
    tags=["Admin Tickets"],
)
def update_ticket(
    ticket_id: int,
    ticket_status: Literal[
        "Open",
        "In Progress",
        "Resolved",
        "Closed"
    ],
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

    data = TicketUpdate(status=ticket_status)

    updated_ticket = repository.update_ticket(
        ticket=ticket,
        data=data,
    )

    return ApiResponse(
        success=True,
        message="Ticket status updated successfully",
        data=TicketResponse.model_validate(updated_ticket),
    )
