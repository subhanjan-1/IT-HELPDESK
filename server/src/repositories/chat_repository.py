from sqlalchemy.orm import Session

from src.models.chat_model import Chat, ChatSession, ChatRole


class ChatRepository:

    def __init__(self, db: Session):
        self.db = db

    def create_session(self, title: str, user_id: int):
        session = ChatSession(
            title=title,
            user_id=user_id,
        )

        self.db.add(session)
        self.db.commit()
        self.db.refresh(session)

        return session

    def get_sessions(self, user_id: int):
        return (
            self.db.query(ChatSession)
            .filter(ChatSession.user_id == user_id)
            .order_by(ChatSession.id.desc())
            .all()
        )

    def get_session(self, session_id: int, user_id: int):
        return (
            self.db.query(ChatSession)
            .filter(
                ChatSession.id == session_id,
                ChatSession.user_id == user_id,
            )
            .first()
        )

    def create_chat(
        self,
        session_id: int,
        user_id: int,
        content: str,
        role: ChatRole = ChatRole.USER,
        doc_link: str | None = None,
        sources: list[dict] | None = None,
    ):
        chat = Chat(
            chat_content=content,
            session_id=session_id,
            user_id=user_id,
            role=role,
            doc_link=doc_link,
            sources=sources or [],
        )

        self.db.add(chat)
        self.db.commit()
        self.db.refresh(chat)

        return chat

    def delete_session(self, session: ChatSession):
        self.db.delete(session)
        self.db.commit()
