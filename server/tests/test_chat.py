import pytest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.main import app
from src.config.db_config import Base, get_db
from src.models import user_model, chat_model


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(bind=engine)

    TestingSession = sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )

    def override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


@pytest.fixture
def auth(client):
    response = client.post(
        "/auth/signup",
        json={
            "username": "pytest_chat_user",
            "password": "TestPassword@123",
        },
    )

    assert response.status_code == 201, response.text

    token = response.json()["data"]["access_token"]

    return {"Authorization": f"Bearer {token}"}


def create_session(client, auth, title="New Conversation"):
    response = client.post(
        "/chat/sessions",
        json={"title": title},
        headers=auth,
    )

    assert response.status_code == 200, response.text
    return response.json()["id"]


def mock_agent_response(
    answer="Please restart your laptop.",
    draft_action="none",
    pending_ticket=None,
    ticket_offered=False,
):
    return {
        "structured_response": SimpleNamespace(
            answer=answer,
            draft_action=draft_action,
            pending_ticket=pending_ticket,
            ticket_offered=ticket_offered,
        ),
        "messages": [],
    }


def mock_ticket():
    return {
        "success": True,
        "data": {
            "ticket_id": 101,
            "title": "Laptop issue",
            "category": "hardware",
            "priority": "medium",
            "status": "open",
        },
    }


# Tests whether a logged-in user can create a chat session.
def test_create_session(client, auth):
    response = client.post(
        "/chat/sessions",
        json={"title": "IT Support"},
        headers=auth,
    )

    assert response.status_code == 200
    assert response.json()["title"] == "IT Support"


# Tests whether a user can retrieve all their chat sessions.
def test_list_sessions(client, auth):
    create_session(client, auth, "Session One")
    create_session(client, auth, "Session Two")

    response = client.get("/chat/sessions", headers=auth)

    assert response.status_code == 200
    assert len(response.json()) == 2


# Tests whether a user can retrieve a specific chat session.
def test_get_session(client, auth):
    session_id = create_session(client, auth)

    response = client.get(
        f"/chat/sessions/{session_id}",
        headers=auth,
    )

    assert response.status_code == 200
    assert response.json()["id"] == session_id


# Tests whether a nonexistent session returns HTTP 404.
def test_get_invalid_session(client, auth):
    response = client.get(
        "/chat/sessions/99999",
        headers=auth,
    )

    assert response.status_code == 404


# Tests whether a user can delete their chat session.
def test_delete_session(client, auth):
    session_id = create_session(client, auth)

    response = client.delete(
        f"/chat/sessions/{session_id}",
        headers=auth,
    )

    assert response.status_code == 200
    assert response.json()["success"] is True

    response = client.get(
        f"/chat/sessions/{session_id}",
        headers=auth,
    )

    assert response.status_code == 404


# Tests whether deleting a nonexistent session returns HTTP 404.
def test_delete_invalid_session(client, auth):
    response = client.delete(
        "/chat/sessions/99999",
        headers=auth,
    )

    assert response.status_code == 404


# Tests whether empty messages are blocked by the input guardrail.
def test_empty_message(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/messages",
        data={"chat_content": "   "},
        headers=auth,
    )

    assert response.status_code == 200
    result = response.json()

    assert "Please enter a message" in result["ai_message"]["chat_content"]
    assert result["sources"] == []
    assert result["draft_action"] == "none"


# Tests whether missing chat_content returns HTTP 422.
def test_missing_message(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/messages",
        data={},
        headers=auth,
    )

    assert response.status_code == 422


# Tests whether messages exceeding the word limit are blocked.
def test_long_message(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/messages",
        data={"chat_content": "hello " * 10000},
        headers=auth,
    )

    assert response.status_code == 200
    assert "too long" in (
        response.json()["ai_message"]["chat_content"].lower()
    )


# Tests whether Python source code is blocked by the guardrail.
def test_code_message(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/messages",
        data={
            "chat_content": "def hello():\n    print('hello')"
        },
        headers=auth,
    )

    assert response.status_code == 200
    assert response.json()["pending_ticket"] is None
    assert response.json()["sources"] == []


# Tests whether invalid ticket draft JSON returns HTTP 400.
def test_invalid_draft(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/messages",
        data={
            "chat_content": "Update my ticket",
            "current_draft": "{invalid-json}",
        },
        headers=auth,
    )

    assert response.status_code == 400


# Tests whether sending a message to a nonexistent session returns HTTP 404.
def test_message_invalid_session(client, auth):
    response = client.post(
        "/chat/sessions/99999/messages",
        data={"chat_content": "Hello"},
        headers=auth,
    )

    assert response.status_code == 404


# Tests whether the chat endpoint returns a successful mocked AI response.
def test_ai_response_success(client, auth):
    session_id = create_session(client, auth)

    with patch(
        "src.routes.chat.helpdesk_agent.invoke",
        return_value=mock_agent_response(),
    ):
        response = client.post(
            f"/chat/sessions/{session_id}/messages",
            data={"chat_content": "My laptop is slow"},
            headers=auth,
        )

    assert response.status_code == 200, response.text
    assert (
        response.json()["ai_message"]["chat_content"]
        == "Please restart your laptop."
    )
    assert response.json()["draft_action"] == "none"
    assert response.json()["ticket"] is None


# Tests whether an AI agent exception returns HTTP 503.
def test_ai_failure(client, auth):
    session_id = create_session(client, auth)

    with patch(
        "src.routes.chat.helpdesk_agent.invoke",
        side_effect=RuntimeError("Gemini unavailable"),
    ):
        response = client.post(
            f"/chat/sessions/{session_id}/messages",
            data={"chat_content": "My WiFi is not working"},
            headers=auth,
        )

    assert response.status_code == 503


# Tests whether an empty AI answer returns HTTP 503.
def test_ai_empty_response(client, auth):
    session_id = create_session(client, auth)

    with patch(
        "src.routes.chat.helpdesk_agent.invoke",
        return_value=mock_agent_response(answer=""),
    ):
        response = client.post(
            f"/chat/sessions/{session_id}/messages",
            data={"chat_content": "Help with my laptop"},
            headers=auth,
        )

    assert response.status_code == 503


# Tests whether the first message automatically updates the session title.
def test_ai_auto_session_title(client, auth):
    session_id = create_session(client, auth)

    with patch(
        "src.routes.chat.helpdesk_agent.invoke",
        return_value=mock_agent_response(),
    ):
        response = client.post(
            f"/chat/sessions/{session_id}/messages",
            data={"chat_content": "My laptop is slow"},
            headers=auth,
        )

    assert response.status_code == 200

    session_response = client.get(
        f"/chat/sessions/{session_id}",
        headers=auth,
    )

    assert session_response.json()["title"] == "My laptop is slow"


# Tests whether both user and AI messages are saved in the session.
def test_ai_message_saved(client, auth):
    session_id = create_session(client, auth)

    with patch(
        "src.routes.chat.helpdesk_agent.invoke",
        return_value=mock_agent_response(),
    ):
        response = client.post(
            f"/chat/sessions/{session_id}/messages",
            data={"chat_content": "My laptop is slow"},
            headers=auth,
        )

    assert response.status_code == 200

    session_response = client.get(
        f"/chat/sessions/{session_id}",
        headers=auth,
    )

    messages = session_response.json()["chats"]

    assert len(messages) == 2


# Tests whether incomplete ticket details return HTTP 422.
def test_confirm_ticket_missing_fields(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        f"/chat/sessions/{session_id}/confirm-ticket",
        json={"title": "Laptop issue"},
        headers=auth,
    )

    assert response.status_code == 422

# Tests whether creating a chat session without JWT returns HTTP 401.
def test_create_session_without_token(client):
    response = client.post(
        "/chat/sessions",
        json={"title": "Unauthorized Session"},
    )

    assert response.status_code == 401


# Tests whether an invalid JWT token returns HTTP 401.
def test_invalid_jwt_token(client):
    response = client.get(
        "/chat/sessions",
        headers={
            "Authorization": "Bearer invalid.jwt.token",
        },
    )

    assert response.status_code == 401


# Tests whether another user is blocked from accessing a private session.
def test_other_user_cannot_access_session(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        "/auth/signup",
        json={
            "username": "pytest_second_user",
            "password": "TestPassword@123",
        },
    )

    assert response.status_code == 201

    second_token = response.json()["data"]["access_token"]

    response = client.get(
        f"/chat/sessions/{session_id}",
        headers={
            "Authorization": f"Bearer {second_token}",
        },
    )

    assert response.status_code == 404


# Tests whether another user is blocked from deleting a private session.
def test_other_user_cannot_delete_session(client, auth):
    session_id = create_session(client, auth)

    response = client.post(
        "/auth/signup",
        json={
            "username": "pytest_second_user",
            "password": "TestPassword@123",
        },
    )

    assert response.status_code == 201

    second_token = response.json()["data"]["access_token"]

    response = client.delete(
        f"/chat/sessions/{session_id}",
        headers={
            "Authorization": f"Bearer {second_token}",
        },
    )

    assert response.status_code == 404