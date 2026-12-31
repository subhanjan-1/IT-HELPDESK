import time
from datetime import datetime, timezone

import pytest
from sqlalchemy import select

from src.config.db_config import SessionLocal
from src.models.ticket_model import Ticket
from src.models.ticket_log_model import TicketLog
from src.models.user_model import User, UserRole
from src.repositories.user_repositories import UserRepository


def test_auto_close_ticket():

    db = SessionLocal()
    ticket_id = None

    try:
        user_repo = UserRepository(db)

        user = user_repo.get_by_username("auto_close_test_user")

        if user is None:
            user = user_repo.create_user(
                username="auto_close_test_user",
                password_hash="test_only_not_a_real_password_hash",
                role=UserRole.USER,
            )
            print(f"\n[USER CREATED] User ID: {user.id}")
        else:
            print(f"\n[USER EXISTS] User ID: {user.id}")

        now = datetime.now(timezone.utc)

        ticket = Ticket(
            title="Pytest Auto Close Test",
            description="Testing automatic closure after 4 minutes",
            category="Software",
            priority="Low",
            status="Resolved",
            created_by=user.id,
            resolved_at=now,
        )

        db.add(ticket)
        db.flush()

        ticket_id = ticket.ticket_id

        db.add(
            TicketLog(
                ticket_id=ticket_id,
                from_status=None,
                to_status="Resolved",
                changed_by=user.id,
                note="Created for automatic closure pytest",
            )
        )

        db.commit()

        print("\n========== TEST STARTED ==========")
        print(f"[CREATED] Ticket ID: {ticket_id}")
        print("[STATUS] Resolved")
        print(f"[RESOLVED AT] {now}")
        print("[WAITING] Scheduler will close ticket after 4 minutes")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()

    timeout = 330
    interval = 10
    elapsed = 0

    while elapsed < timeout:
        time.sleep(interval)
        elapsed += interval

        with SessionLocal() as check_db:
            current_ticket = check_db.get(Ticket, ticket_id)

            assert current_ticket is not None, "Test ticket disappeared"

            print(
                f"[CHECK] {elapsed}s elapsed | "
                f"Ticket ID: {ticket_id} | "
                f"Status: {current_ticket.status}"
            )

            if current_ticket.status == "Closed":
                print("\n========== TEST PASSED ==========")
                print(f"[SUCCESS] Ticket {ticket_id} automatically closed")
                return

    pytest.fail(
        f"Ticket {ticket_id} was not automatically closed within 330 seconds"
    )