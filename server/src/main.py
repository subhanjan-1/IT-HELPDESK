from contextlib import asynccontextmanager

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from src.config.db_config import Base, engine
from src.exception_handlers import register_exception_handlers
from src.helper.azure_doc_upload import upload_document
from src.models import User
from src.routes.user import router as user_router
from src.schemas.response_schema import ApiResponse
from server.src.routes.rag_documents_upload_demo_testing import router as documents_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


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
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

app.include_router(user_router)
app.include_router(documents_router)


@app.get("/health", response_model=ApiResponse[dict])
def health():
    return ApiResponse(
        success=True,
        message="Service is running",
        data={"status": "ok"},
    )


@app.post("/upload")
def upload(file: UploadFile = File(...)):
    metadata = upload_document(file)
    return ApiResponse(
        success=True,
        message="File uploaded successfully",
        data=metadata,
    )
