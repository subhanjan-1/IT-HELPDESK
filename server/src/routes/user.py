import jwt

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.config.db_config import get_db
from src.models.user_model import User, UserRole
from src.repositories.user_repositories import UserRepository
from src.schemas.response_schema import ApiResponse
from src.schemas.user_schema import (
    AuthResponse,
    LoginRequest,
    SignupRequest,
    UserResponse,
)
from src.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
    db: Session = Depends(get_db),
) -> User:

    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    try:
        payload = decode_access_token(
            credentials.credentials
        )

        user_id = int(payload["sub"])

        if user_id <= 0:
            raise ValueError("Invalid user ID")

    except (jwt.InvalidTokenError, ValueError, TypeError, KeyError):
        raise unauthorized

    user = UserRepository(db).get_by_id(user_id)

    if user is None:
        raise unauthorized

    return user


def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:

    if current_user.role != UserRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    return current_user


@router.post(
    "/signup",
    response_model=ApiResponse[AuthResponse],
    status_code=status.HTTP_201_CREATED,
)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db),
):
    repository = UserRepository(db)
    username = data.username.lower()

    if repository.get_by_username(username):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists",
        )

    try:
        user = repository.create_user(
            username=username,
            password_hash=hash_password(data.password),
        )

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists",
        )

    return ApiResponse(
        success=True,
        message="Signup successful",
        data=AuthResponse(
            access_token=create_access_token(user.id),
            user=UserResponse.model_validate(user),
        ),
    )


@router.post(
    "/login",
    response_model=ApiResponse[AuthResponse],
)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    repository = UserRepository(db)

    user = repository.get_by_username(
        data.username.lower()
    )

    if (
        user is None
        or not verify_password(
            data.password,
            user.password_hash,
        )
        or user.role != data.role
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return ApiResponse(
        success=True,
        message="Login successful",
        data=AuthResponse(
            access_token=create_access_token(user.id),
            user=UserResponse.model_validate(user),
        ),
    )


@router.get(
    "/me",
    response_model=ApiResponse[UserResponse],
)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return ApiResponse(
        success=True,
        message="User profile fetched successfully",
        data=UserResponse.model_validate(current_user),
    )