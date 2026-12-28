from pydantic import BaseModel, ConfigDict, Field

from src.models.chat_model import ChatRole


class ChatSessionCreate(BaseModel):
    title: str


class ChatSessionResponse(BaseModel):
    id: int
    title: str
    user_id: int

    model_config = ConfigDict(from_attributes=True)


class ChatSource(BaseModel):
    document_id: int | str | None = None
    filename: str
    page: int | None = None


class ChatResponse(BaseModel):
    id: int
    chat_content: str
    session_id: int
    user_id: int
    role: ChatRole
    doc_link: str | None = None
    sources: list[ChatSource] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ChatSessionDetail(ChatSessionResponse):
    chats: list[ChatResponse]


class ChatAskRequest(BaseModel):
    question: str = Field(
        min_length=1,
        max_length=2000,
    )


class ChatAskResponse(BaseModel):
    answer: str
    session_id: int


class ChatMessageResponse(BaseModel):
    user_message: ChatResponse
    ai_message: ChatResponse
    sources: list[ChatSource] = Field(default_factory=list)
