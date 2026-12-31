import json

from sqlalchemy import select, func, case, asc, desc
from sqlalchemy.orm import Session, selectinload

from src.models.ticket_model import Ticket
from src.models.ticket_log_model import TicketLog
from src.schemas.ticket_schema import TicketCreate, TicketUpdate
from datetime import datetime, timezone


def _parse_image_urls(raw: str | None) -> list[str]:
    if not raw or not raw.strip():
        return []
    text = raw.strip()
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(u).strip() for u in parsed if str(u).strip()]
        except json.JSONDecodeError:
            pass
    return [text]


def _merge_image_urls(existing_raw: str | None, new_urls: list[str]) -> str | None:
    seen: list[str] = []
    for url in [*_parse_image_urls(existing_raw), *new_urls]:
        cleaned = url.strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    if not seen:
        return None
    if len(seen) == 1:
        return seen[0]
    return json.dumps(seen)


class TicketRepository:

    def __init__(self, db: Session):
        self.db = db

    def create_ticket(self, data: TicketCreate, user_id: int) -> Ticket:

        incoming_urls: list[str] = []
        if data.image_url:
            incoming_urls.append(data.image_url)
        if data.image_urls:
            incoming_urls.extend(data.image_urls)

        ticket = Ticket(
            title=data.title,
            description=data.description,
            category=data.category,
            priority=data.priority,
            image_url=_merge_image_urls(None, incoming_urls),
            created_by=user_id,
            status="Open",
        )

        self.db.add(ticket)
        self.db.commit()
        self.db.refresh(ticket)

        self.add_log(
            ticket_id=ticket.ticket_id,
            from_status=None,
            to_status=ticket.status,
            changed_by=user_id,
            note="Ticket created",
        )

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
        changed_by: int | None = None,
                ) -> Ticket:

        old_status = ticket.status
        updates = data.model_dump(exclude_unset=True)

        for field, value in updates.items():
            setattr(ticket, field, value)

        if old_status != ticket.status:

            if ticket.status == "Resolved":
                ticket.resolved_at = datetime.now(timezone.utc)

                print(
                    f"[TICKET RESOLVED] "
                    f"Ticket ID: {ticket.ticket_id} | "
                    f"Resolved At: {ticket.resolved_at} | "
                    f"Auto-close after 24 hours"
                )

            else:
                ticket.resolved_at = None

            print(
                f"[TICKET STATUS CHANGED] "
                f"Ticket ID: {ticket.ticket_id} | "
                f"{old_status} -> {ticket.status}"
            )

        if (
            data.status == "Hold"
            and data.resolution_notes
            and data.resolution_notes.strip()
        ):
            note = data.resolution_notes.strip()
            entry = f"\n\n[Admin Hold]: {note}"
            combined = f"{ticket.description}{entry}"

            ticket.description = (
                combined[-1000:]
                if len(combined) > 1000
                else combined
            )

        self.db.commit()
        self.db.refresh(ticket)

        if (
            old_status != ticket.status
            or (data.resolution_notes and data.resolution_notes.strip())
        ):
            self.add_log(
                ticket_id=ticket.ticket_id,
                from_status=old_status,
                to_status=ticket.status,
                changed_by=changed_by,
                note=(
                    data.resolution_notes.strip()
                    if data.resolution_notes
                    else None
                ),
            )

        return ticket

    def respond_to_hold(
        self,
        ticket: Ticket,
        response_text: str,
        image_url: str | None = None,
        image_urls: list[str] | None = None,
    ) -> Ticket:

        incoming_urls: list[str] = []
        if image_url and image_url.strip():
            incoming_urls.append(image_url.strip())
        if image_urls:
            incoming_urls.extend(u.strip() for u in image_urls if u and u.strip())

        parts = []
        cleaned = response_text.strip()
        if cleaned:
            parts.append(f"[User Reply]: {cleaned}")
        for url in incoming_urls:
            parts.append(f"[Image]: {url}")

        if incoming_urls:
            ticket.image_url = _merge_image_urls(ticket.image_url, incoming_urls)

        entry = "\n\n" + "\n\n".join(parts)
        updated_description = f"{ticket.description}{entry}"
        ticket.description = (
            updated_description[-1000:]
            if len(updated_description) > 1000
            else updated_description
        )
        ticket.status = "In Progress"

        self.db.commit()
        self.db.refresh(ticket)

        self.add_log(
            ticket_id=ticket.ticket_id,
            from_status="Hold",
            to_status="In Progress",
            changed_by=ticket.created_by,
            note=cleaned or ("Attached reference image(s)" if incoming_urls else "User replied"),
        )

        return ticket

    def add_log(
        self,
        ticket_id: int,
        to_status: str,
        from_status: str | None = None,
        changed_by: int | None = None,
        note: str | None = None,
    ) -> TicketLog:

        log = TicketLog(
            ticket_id=ticket_id,
            from_status=from_status,
            to_status=to_status,
            changed_by=changed_by,
            note=note,
        )
        self.db.add(log)
        self.db.commit()
        self.db.refresh(log)
        return log

    def get_ticket_logs(self, ticket_id: int) -> list[TicketLog]:

        return list(
            self.db.scalars(
                select(TicketLog)
                .options(selectinload(TicketLog.actor))
                .where(TicketLog.ticket_id == ticket_id)
                .order_by(TicketLog.created_at.asc(), TicketLog.log_id.asc())
            ).all()
        )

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
            "hold": counts.get("Hold", 0),
            "resolved": counts.get("Resolved", 0),
            "closed": counts.get("Closed", 0),
        }