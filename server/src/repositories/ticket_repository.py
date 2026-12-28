from sqlalchemy import select, func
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
    ) -> list[Ticket]:

        query = select(Ticket)

        if status:
            query = query.where(Ticket.status == status)

        if priority:
            query = query.where(Ticket.priority == priority)

        if category:
            query = query.where(Ticket.category == category)

        query = query.order_by(Ticket.created_at.desc())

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