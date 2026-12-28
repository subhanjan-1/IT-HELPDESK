from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from src.schemas.ticket_schema import TicketCreate


@pytest.fixture
def setup(monkeypatch):

    from src.routes import tickets

    repo = MagicMock()
    db = MagicMock()

    user = SimpleNamespace(
        id=1,
        username="anshu",
        role="user",
    )

    admin = SimpleNamespace(
        id=2,
        username="admin",
        role="admin",
    )

    ticket = SimpleNamespace(
        ticket_id=1,
        title="VPN not connecting",
        description="Unable to connect to office VPN",
        category="Network",
        priority="High",
        status="Open",
        created_by=1,
        creator=user,
        resolution_notes=None,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    monkeypatch.setattr(
        tickets,
        "TicketRepository",
        lambda db: repo,
    )

    repo.create_ticket.return_value = ticket
    repo.get_by_id.return_value = ticket
    repo.get_user_tickets.return_value = [ticket]
    repo.get_all_tickets.return_value = [ticket]

    repo.get_ticket_stats.return_value = {
        "total": 1,
        "open": 1,
        "in_progress": 0,
        "resolved": 0,
        "closed": 0,
    }

    def update_ticket(ticket, data):
        ticket.status = data.status
        return ticket

    repo.update_ticket.side_effect = update_ticket

    return tickets, repo, db, user, admin, ticket


def make_ticket_request():

    return TicketCreate(
        title="VPN not connecting",
        description="Unable to connect to office VPN",
        category="Network",
        priority="High",
    )


# USER TESTS


def test_create_ticket(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.create_ticket(
        data=make_ticket_request(),
        current_user=user,
        db=db,
    )

    assert result.success is True
    assert result.data.ticket_id == 1
    assert result.data.created_by == 1
    assert result.data.created_by_username == "anshu"

    repo.create_ticket.assert_called_once_with(
        data=make_ticket_request(),
        user_id=1,
    )


def test_view_my_tickets(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.get_my_tickets(
        current_user=user,
        db=db,
    )

    assert result.success is True
    assert len(result.data) == 1
    assert result.data[0].created_by == user.id


def test_track_ticket(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.track_ticket(
        ticket_id=1,
        current_user=user,
        db=db,
    )

    assert result.data.status == "Open"


def test_cannot_view_other_user_ticket(setup):

    routes, repo, db, user, admin, ticket = setup

    other_user = SimpleNamespace(
        id=3,
        username="other",
        role="user",
    )

    with pytest.raises(HTTPException) as error:

        routes.track_ticket(
            ticket_id=1,
            current_user=other_user,
            db=db,
        )

    assert error.value.status_code == 404


# ADMIN TESTS


def test_admin_view_all_tickets(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.get_all_tickets(
        status_filter=None,
        priority=None,
        category=None,
        admin=admin,
        db=db,
    )

    assert result.success is True
    assert len(result.data) == 1


def test_admin_filter_tickets(setup):

    routes, repo, db, user, admin, ticket = setup

    routes.get_all_tickets(
        status_filter="Open",
        priority="High",
        category="Network",
        admin=admin,
        db=db,
    )

    repo.get_all_tickets.assert_called_once_with(
        status="Open",
        priority="High",
        category="Network",
    )


def test_admin_dashboard(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.get_ticket_stats(
        admin=admin,
        db=db,
    )

    assert result.success is True
    assert result.data.total == 1
    assert result.data.open == 1


def test_admin_update_ticket_status(setup):

    routes, repo, db, user, admin, ticket = setup

    result = routes.update_ticket(
        ticket_id=1,
        ticket_status="In Progress",
        admin=admin,
        db=db,
    )

    assert result.success is True
    assert result.data.status == "In Progress"

    repo.update_ticket.assert_called_once()


# ERROR TESTS


@pytest.mark.parametrize(
    "function_name",
    [
        "track_ticket",
        "update_ticket",
    ],
)
def test_ticket_not_found(setup, function_name):

    routes, repo, db, user, admin, ticket = setup

    repo.get_by_id.return_value = None

    if function_name == "track_ticket":

        with pytest.raises(HTTPException) as error:

            routes.track_ticket(
                ticket_id=999,
                current_user=user,
                db=db,
            )

    else:

        with pytest.raises(HTTPException) as error:

            routes.update_ticket(
                ticket_id=999,
                ticket_status="Resolved",
                admin=admin,
                db=db,
            )

    assert error.value.status_code == 404