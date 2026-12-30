import json

from sqlalchemy import select, func, case, asc, desc
from sqlalchemy.orm import Session

from src.models.ticket_model import Ticket
from src.schemas.ticket_schema import TicketCreate, TicketUpdate


class TicketRepository:

    def __init__(self, db: Session):
        self.db = db

    def create_ticket(self, data: TicketCreate, user_id: int) -> Ticket:

        ticket = Ticket(
            title=data.title,
            description=data.description,
            category=data.category,
            priority=data.priority,
            created_by=user_id,
            status="Open",
        )

        self.db.add(ticket)
        self.db.commit()
        self.db.refresh(ticket)

        return ticket

    def get_by_id(self, ticket_id: int) -> Ticket | None:

        return self.db.scalar(
            select(Ticket).where(Ticket.ticket_id == ticket_id)
        )

    def get_user_tickets(self, user_id: int) -> list[Ticket]:

        return list(
            self.db.scalars(
                select(Ticket)
                .where(Ticket.created_by == user_id)
                .order_by(Ticket.created_at.desc())
            ).all()
        )

    def get_all_tickets(
    self,
    status: str | None = None,
    priority: str | None = None,
    category: str | None = None,
    raised_by: int | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    ) -> list[Ticket]:

        query = select(Ticket)

        # Existing filters
        if status:
            query = query.where(Ticket.status == status)

        if priority:
            query = query.where(Ticket.priority == priority)

        if category:
            query = query.where(Ticket.category == category)

        # NEW: Filter by user ID
        if raised_by is not None:
            query = query.where(Ticket.created_by == raised_by)

        # NEW: Custom status ordering
        status_order = case(
        (Ticket.status == "Open", 1),
        (Ticket.status == "In Progress", 2),
        (Ticket.status == "Hold", 3),
        (Ticket.status == "Resolved", 4),
        (Ticket.status == "Closed", 5),
        else_=6,
        )

        # NEW: Custom priority ordering
        priority_order = case(
        (Ticket.priority == "Low", 1),
        (Ticket.priority == "Medium", 2),
        (Ticket.priority == "High", 3),
        else_=4,
        )

        # NEW: Available sorting options
        sort_columns = {
        "ticket_id": Ticket.ticket_id,
        "status": status_order,
        "priority": priority_order,
        "created_at": Ticket.created_at,
        }

        sort_column = sort_columns.get(
        sort_by,
        Ticket.created_at,
        )

        # Apply ascending or descending sorting
        if sort_order == "asc":
            query = query.order_by(
            asc(sort_column),
            Ticket.ticket_id.asc(),
        )
        else:
            query = query.order_by(
            desc(sort_column),
            Ticket.ticket_id.desc(),
        )

        return list(self.db.scalars(query).all())

    def update_ticket(
        self,
        ticket: Ticket,
        data: TicketUpdate,
    ) -> Ticket:

        updates = data.model_dump(exclude_unset=True)

        for field, value in updates.items():
            setattr(ticket, field, value)

        self.db.commit()
        self.db.refresh(ticket)

        return ticket

    def get_ticket_stats(self) -> dict:

        rows = self.db.execute(
            select(Ticket.status, func.count(Ticket.ticket_id))
            .group_by(Ticket.status)
        ).all()

        counts = dict(rows)

        return {
            "total": sum(counts.values()),
            "open": counts.get("Open", 0),
            "in_progress": counts.get("In Progress", 0),
            "resolved": counts.get("Resolved", 0),
            "closed": counts.get("Closed", 0),
        }