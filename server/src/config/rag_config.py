import os

from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

from src.config.db_config import BASE_DIR


load_dotenv(BASE_DIR / ".env")


# Persistent ChromaDB directory
CHROMA_DIR = DATABASE_DIR = BASE_DIR / "database" /"chroma_db"

CHROMA_DIR.mkdir(parents=True, exist_ok=True)


# Gemini embedding model
embeddings = GoogleGenerativeAIEmbeddings(
    model=os.getenv(
        "GOOGLE_EMBEDDING_MODEL",
        "gemini-embedding-001"
    )
)


# ChromaDB vector store
vector_store = Chroma(
    collection_name=os.getenv(
        "CHROMA_COLLECTION_NAME",
        "IT_HELPDESK_knowledge"
    ),
    embedding_function=embeddings,
    persist_directory=str(CHROMA_DIR)
)


# LangChain text splitter
text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=800,
    chunk_overlap=150
)
