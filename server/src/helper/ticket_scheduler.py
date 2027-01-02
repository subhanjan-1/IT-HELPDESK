from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import select

from src.config.db_config import SessionLocal
from src.models.ticket_log_model import TicketLog
from src.models.ticket_model import Ticket


scheduler = BackgroundScheduler(timezone="UTC")


def close_resolved_tickets():
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(minutes=1)

    print("\n[TICKET SCHEDULER] Checking resolved tickets...")

    db = SessionLocal()

    try:
        tickets = db.scalars(
            select(Ticket).where(
                Ticket.status == "Resolved",
                Ticket.resolved_at.is_not(None),
                Ticket.resolved_at <= cutoff,
            )
        ).all()

        if not tickets:
            print("[TICKET SCHEDULER] No tickets eligible for closure.")
            return

        for ticket in tickets:
            ticket.status = "Closed"
            ticket.updated_at = now
            db.add(
                TicketLog(
                    ticket_id=ticket.ticket_id,
                    from_status="Resolved",
                    to_status="Closed",
                    changed_by=None,
                    note="Auto-closed after resolution period",
                )
            )

            print(
                f"[TICKET CLOSED] "
                f"Ticket ID: {ticket.ticket_id} | "
                f"Resolved At: {ticket.resolved_at} | "
                f"New Status: Closed"
            )

        db.commit()

        print(
            f"[TICKET SCHEDULER] "
            f"Successfully closed {len(tickets)} ticket(s)."
        )

    except Exception as e:
        db.rollback()
        print(f"[TICKET SCHEDULER ERROR] {e}")

    finally:
        db.close()


def start_ticket_scheduler():
    if not scheduler.running:
        scheduler.add_job(
            close_resolved_tickets,
            trigger="interval",
            minutes=1,
            id="auto_close_tickets",
            replace_existing=True,
            max_instances=1,
            coalesce=True,
        )

        scheduler.start()

        print("[TICKET SCHEDULER] Started successfully.")
        print("[TICKET SCHEDULER] Checking every 1 minute.")
        print("[TICKET SCHEDULER] Auto-close after 24 hours.")


def stop_ticket_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
        print("[TICKET SCHEDULER] Stopped.")