from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError

from src.schemas.user_schema import SignupRequest, LoginRequest


@pytest.fixture
def setup(monkeypatch):

    from src.routes import user

    repo = MagicMock()
    db = MagicMock()

    normal_user = SimpleNamespace(
        id=1,
        username="anshu",
        password_hash="hashed_password",
        role="user",
    )

    admin_user = SimpleNamespace(
        id=2,
        username="admin",
        password_hash="hashed_password",
        role="admin",
    )

    monkeypatch.setattr(
        user,
        "UserRepository",
        lambda db: repo,
    )

    monkeypatch.setattr(
        user,
        "hash_password",
        lambda password: "hashed_password",
    )

    monkeypatch.setattr(
        user,
        "verify_password",
        lambda password, hashed: password == "password123",
    )

    monkeypatch.setattr(
        user,
        "create_access_token",
        lambda user_id: "test_token",
    )

    repo.get_by_username.return_value = None
    repo.get_by_id.return_value = normal_user
    repo.create_user.return_value = normal_user

    return user, repo, db, normal_user, admin_user


# SIGNUP TESTS


def test_signup_success(setup):

    user, repo, db, normal_user, admin_user = setup

    result = user.signup(
        SignupRequest(
            username="Anshu",
            password="password123",
        ),
        db,
    )

    assert result.success is True
    assert result.data.user.username == "anshu"
    assert result.data.access_token == "test_token"

    repo.create_user.assert_called_once_with(
        username="anshu",
        password_hash="hashed_password",
    )


def test_duplicate_signup(setup):

    user, repo, db, normal_user, admin_user = setup

    repo.get_by_username.return_value = normal_user

    with pytest.raises(HTTPException) as error:

        user.signup(
            SignupRequest(
                username="anshu",
                password="password123",
            ),
            db,
        )

    assert error.value.status_code == 409


def test_signup_database_conflict(setup):

    user, repo, db, normal_user, admin_user = setup

    repo.create_user.side_effect = IntegrityError(
        "INSERT",
        {},
        Exception("Duplicate username"),
    )

    with pytest.raises(HTTPException) as error:

        user.signup(
            SignupRequest(
                username="anshu",
                password="password123",
            ),
            db,
        )

    assert error.value.status_code == 409
    db.rollback.assert_called_once()


# LOGIN TESTS


def test_login_success(setup):

    user, repo, db, normal_user, admin_user = setup

    repo.get_by_username.return_value = normal_user

    result = user.login(
        LoginRequest(
            username="Anshu",
            password="password123",
            role="user",
        ),
        db,
    )

    assert result.success is True
    assert result.data.access_token == "test_token"


@pytest.mark.parametrize(
    "password,role",
    [
        ("wrongpassword", "user"),
        ("password123", "admin"),
    ],
)
def test_invalid_login(setup, password, role):

    user, repo, db, normal_user, admin_user = setup

    repo.get_by_username.return_value = normal_user

    with pytest.raises(HTTPException) as error:

        user.login(
            LoginRequest(
                username="anshu",
                password=password,
                role=role,
            ),
            db,
        )

    assert error.value.status_code == 401


def test_login_unknown_user(setup):

    user, repo, db, normal_user, admin_user = setup

    repo.get_by_username.return_value = None

    with pytest.raises(HTTPException) as error:

        user.login(
            LoginRequest(
                username="unknown",
                password="password123",
                role="user",
            ),
            db,
        )

    assert error.value.status_code == 401


# AUTHENTICATION TESTS


def test_get_current_user_success(setup, monkeypatch):

    user, repo, db, normal_user, admin_user = setup

    monkeypatch.setattr(
        user,
        "decode_access_token",
        lambda token: {"sub": "1"},
    )

    credentials = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials="valid_token",
    )

    result = user.get_current_user(
        credentials=credentials,
        db=db,
    )

    assert result.id == 1


def test_missing_token(setup):

    user, repo, db, normal_user, admin_user = setup

    with pytest.raises(HTTPException) as error:

        user.get_current_user(
            credentials=None,
            db=db,
        )

    assert error.value.status_code == 401


def test_invalid_token(setup, monkeypatch):

    user, repo, db, normal_user, admin_user = setup

    monkeypatch.setattr(
        user,
        "decode_access_token",
        lambda token: {"sub": "invalid"},
    )

    credentials = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials="invalid_token",
    )

    with pytest.raises(HTTPException) as error:

        user.get_current_user(
            credentials=credentials,
            db=db,
        )

    assert error.value.status_code == 401


# ADMIN AUTHORIZATION TESTS


def test_admin_access_success(setup):

    user, repo, db, normal_user, admin_user = setup

    result = user.require_admin(
        current_user=admin_user,
    )

    assert result.role == "admin"


def test_normal_user_admin_access_denied(setup):

    user, repo, db, normal_user, admin_user = setup

    with pytest.raises(HTTPException) as error:

        user.require_admin(
            current_user=normal_user,
        )

    assert error.value.status_code == 403


# USER PROFILE TEST


def test_get_profile(setup):

    user, repo, db, normal_user, admin_user = setup

    result = user.get_me(
        current_user=normal_user,
    )

    assert result.success is True
    assert result.data.username == "anshu"
    assert result.data.role == "user"