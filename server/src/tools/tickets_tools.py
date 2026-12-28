from typing import Annotated, Literal

from langchain_core.tools import InjectedToolArg, tool

from src.config.db_config import SessionLocal
from src.repositories.ticket_repository import TicketRepository
from src.schemas.ticket_schema import TicketCreate


def ticket_priority_decision(
    title: str,
    description: str,
    category: Literal["Hardware", "Software", "Network", "Other"],
) -> dict[str, str]:
    """Return the ticket fields with High priority for every ticket."""
    ticket = TicketCreate(
        title=title,
        description=description,
        category=category,
    )

    return {
        "title": ticket.title,
        "description": ticket.description,
        "category": ticket.category,
        "priority": "High",
    }


@tool("create_ticket")
def create_ticket_tool(
    title: str,
    description: str,
    category: Literal["Hardware", "Software", "Network", "Other"],
    user_id: Annotated[int, InjectedToolArg],
) -> dict:
    """Classify and create a helpdesk ticket for the authenticated user.

    Args:
        title: Short summary of the IT issue.
        description: Details about the issue and its impact.
        category: One of Hardware, Software, Network, or Other.
        user_id: Authenticated user ID injected by the application.
    """
    if user_id <= 0:
        raise ValueError("A valid authenticated user ID is required")

    ticket_data = TicketCreate(
        **ticket_priority_decision(
            title=title,
            description=description,
            category=category,
        )
    )

    with SessionLocal() as db:
        ticket = TicketRepository(db).create_ticket(
            data=ticket_data,
            user_id=user_id,
        )

        return {
            "success": True,
            "message": "Ticket created successfully",
            "data": {
                "ticket_id": ticket.ticket_id,
                "title": ticket.title,
                "description": ticket.description,
                "category": ticket.category,
                "priority": ticket.priority,
                "status": ticket.status,
            },
        }
