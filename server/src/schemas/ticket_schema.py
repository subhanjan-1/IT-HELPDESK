from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, AliasPath


class TicketCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = Field(min_length=5, max_length=1000)
    category: Literal["Hardware", "Software", "Network", "Other"]


class TicketCreate(TicketCreateRequest):
    priority: Literal["Low", "Medium", "High"] = "Medium"


class TicketUpdate(BaseModel):
    status: Literal[
        "Open",
        "In Progress",
        "Resolved",
        "Closed"
    ]

    resolution_notes: str | None = Field(
        default=None,
        max_length=1000,
    )
    

class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ticket_id: int
    title: str
    description: str
    category: str
    priority: str
    status: str
    created_by: int

    created_by_username: str = Field(
        validation_alias=AliasPath("creator", "username")
    )

    resolution_notes: str | None
    created_at: datetime
    updated_at: datetime


class TicketStatsResponse(BaseModel):
    total: int
    open: int
    in_progress: int
    resolved: int
    closed: int
