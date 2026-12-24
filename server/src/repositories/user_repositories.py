from sqlalchemy import select
from sqlalchemy.orm import Session

from src.models.user_model import User, UserRole


class UserRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_username(self, username: str) -> User | None:
        statement = select(User).where(
            User.username == username
        )

        return self.db.scalar(statement)

    def get_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def create_user(
        self,
        username: str,
        password_hash: str,
        role: UserRole = UserRole.USER,
    ) -> User:

        user = User(
            username=username,
            password_hash=password_hash,
            role=role.value,
        )

        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        return user