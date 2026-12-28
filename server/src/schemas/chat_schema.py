from pydantic import BaseModel, ConfigDict
 
from src.models.chat_model import ChatRole
 
 
class ChatSessionCreate(BaseModel):
    title: str
 
 
class ChatSessionResponse(BaseModel):
    id: int
    title: str
    user_id: int
 
    model_config = ConfigDict(from_attributes=True)
 
 
class ChatResponse(BaseModel):
    id: int
    chat_content: str
    session_id: int
    user_id: int
    role: ChatRole
    doc_link: str | None = None
 
    model_config = ConfigDict(from_attributes=True)
 
 
class ChatSessionDetail(ChatSessionResponse):
    chats: list[ChatResponse]
 