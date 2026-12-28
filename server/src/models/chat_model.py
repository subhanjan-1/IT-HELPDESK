from enum import Enum

from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.orm import relationship

from src.config.db_config import Base

from sqlalchemy import JSON


class ChatRole(str, Enum):
    USER = "user"
    AI = "ai"


class ChatSession(Base):
    __tablename__ = "chat_sessions"
 
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
 
    chats = relationship(
        "Chat",
        back_populates="session",
        cascade="all, delete-orphan",
    )


class Chat(Base):
    __tablename__ = "chats"

    id = Column(Integer, primary_key=True, index=True)
    chat_content = Column(Text, nullable=False)

    session_id = Column(
        Integer,
        ForeignKey("chat_sessions.id"),
        nullable=False,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )

    role = Column(
        SQLEnum(
            ChatRole,
            values_callable=lambda enum: [e.value for e in enum],
        ),
        nullable=False,
    )

    doc_link = Column(String(2048), nullable=True)

    sources = Column(
        JSON,
        default=list,
        nullable=False,
    )

    session = relationship(
        "ChatSession",
        back_populates="chats",
    )
