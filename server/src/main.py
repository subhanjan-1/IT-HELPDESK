from contextlib import asynccontextmanager

from fastapi import FastAPI

from src.config.db_config import Base, engine
from src.exception_handlers import register_exception_handlers
from src.models import User
from src.routes.user import router as user_router
from src.schemas.response_schema import ApiResponse


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="ResolveIQ API",
    version="1.0.0",
    lifespan=lifespan,
)

register_exception_handlers(app)

app.include_router(user_router)


@app.get("/health", response_model=ApiResponse[dict])
def health():
    return ApiResponse(
        success=True,
        message="Service is running",
        data={"status": "ok"},
    )