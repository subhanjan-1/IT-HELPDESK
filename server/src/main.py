from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.config.db_config import Base, engine
from src.exception_handlers import register_exception_handlers
from src.models import User
from src.models.user_model import User
from src.models.document_model import Document
from src.models.ticket_model import Ticket

from src.routes.user import router as user_router
from src.routes.documents import router as documents_router
from src.routes.chat import router as chat_router
from src.routes.tickets import router as tickets_router

from src.schemas.response_schema import ApiResponse
from src.config.logging_config import setup_agent_logging

from src.helper.ticket_scheduler import (
    start_ticket_scheduler,
    stop_ticket_scheduler,
)


setup_agent_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)

    start_ticket_scheduler()

    try:
        yield
    finally:
        stop_ticket_scheduler()


app = FastAPI(
    title="ResolveIQ API",
    version="1.0.0",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://resolveitfrontend-gzfxhnd0dqafgmfz.centralindia-01.azurewebsites.net"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


register_exception_handlers(app)

app.include_router(user_router)
app.include_router(documents_router)
app.include_router(chat_router)
app.include_router(tickets_router)


@app.get("/health", response_model=ApiResponse[dict])
def health():
    return ApiResponse(
        success=True,
        message="Service is running",
        data={"status": "ok"},
    )