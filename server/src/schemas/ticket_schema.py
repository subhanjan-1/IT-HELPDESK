from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, AliasPath


class TicketCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = Field(min_length=5, max_length=1000)
    category: Literal["Hardware", "Software", "Network", "Other"]
    image_url: str | None = Field(default=None, max_length=2048)
    image_urls: list[str] | None = None


class TicketCreate(TicketCreateRequest):
    priority: Literal["Low", "Medium", "High"] = "Medium"


class TicketUpdate(BaseModel):
    status: Literal[
        "Open",
        "In Progress",
        "Hold",
        "Resolved",
        "Closed"
    ]

    resolution_notes: str | None = Field(
        default=None,
        max_length=1000,
    )


class TicketHoldResponse(BaseModel):
    response: str = Field(min_length=1, max_length=1000)
    image_url: str | None = Field(default=None, max_length=2048)
    image_urls: list[str] | None = None
    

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
    image_url: str | None = None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None


class TicketStatsResponse(BaseModel):
    total: int
    open: int
    in_progress: int
    hold: int = 0
    resolved: int
    closed: int


class TicketLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    log_id: int
    ticket_id: int
    from_status: str | None = None
    to_status: str
    changed_by: int | None = None
    changed_by_username: str | None = Field(
        default=None,
        validation_alias=AliasPath("actor", "username"),
    )
    note: str | None = None
    created_at: datetime
