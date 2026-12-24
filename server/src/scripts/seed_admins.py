import os

from dotenv import load_dotenv
from sqlalchemy.exc import IntegrityError

from src.config.db_config import BASE_DIR, Base, SessionLocal, engine
from src.models.user_model import User, UserRole
from src.repositories.user_repositories import UserRepository
from src.security import hash_password


load_dotenv(BASE_DIR / ".env")


def seed_admins():
    Base.metadata.create_all(bind=engine)

    admins = [
        (
            os.getenv("ADMIN_1_USERNAME"),
            os.getenv("ADMIN_1_PASSWORD"),
        ),
        (
            os.getenv("ADMIN_2_USERNAME"),
            os.getenv("ADMIN_2_PASSWORD"),
        ),
        (
            os.getenv("ADMIN_3_USERNAME"),
            os.getenv("ADMIN_3_PASSWORD"),
        ),
    ]

    for username, password in admins:
        if (
            not username
            or not password
            or not 3 <= len(username) <= 50
            or not username.replace("_", "").isalnum()
            or not 8 <= len(password) <= 128
        ):
            raise ValueError(
                "Configure valid admin usernames and passwords in .env"
            )

    usernames = [username.lower() for username, _ in admins]

    if len(set(usernames)) != len(usernames):
        raise ValueError("Admin usernames must be unique")

    with SessionLocal() as db:
        repository = UserRepository(db)

        for username, password in admins:
            username = username.lower()

            if repository.get_by_username(username):
                print(f"Skipped existing account: {username}")
                continue

            try:
                repository.create_user(
                    username=username,
                    password_hash=hash_password(password),
                    role=UserRole.ADMIN,
                )

                print(f"Created admin: {username}")

            except IntegrityError:
                db.rollback()
                print(f"Skipped existing account: {username}")


if __name__ == "__main__":
    seed_admins()