# ResolveIQ Backend

FastAPI backend for the ResolveIQ GenAI-Powered IT Helpdesk Assistant.

## Prerequisites

- Python 3.11+
- pip
- PowerShell or terminal

## Backend Setup

### 1. Navigate to the server directory

```bash
cd server
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Update the `.env` file with:

- JWT secret key
- JWT token expiration
- Three admin usernames and passwords
- Azure Blob Storage credentials, if required

Generate a secure JWT secret:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

**Important:** Never commit `.env` to Git.

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Seed admin users

```bash
python -m src.scripts.seed_admins
```

This creates three admin accounts using the credentials configured in `.env`.

Existing usernames are skipped.

### 5. Add the shared policy document records

From the `server` directory, run:

```bash
python -m src.scripts.seed_documents
```

The script adds the 12 shared policy document records to the local SQLite
`documents` table. Existing rows with the same document IDs and names are
skipped, so the script can be run again safely. If an ID or unique document
name/blob name conflicts with a different record, the script stops and rolls
back its changes.

This script only adds database metadata. It does not upload files to Azure,
create local copies under `server/docs/`, or ingest documents into ChromaDB.

### 6. Start the FastAPI server

```bash
python -m uvicorn src.main:app --reload --host 127.0.0.1 --port 8081
```

## API Documentation

Once the server starts, open:

- **Swagger UI:** http://127.0.0.1:8081/docs
- **OpenAPI JSON:** http://127.0.0.1:8081/openapi.json
- **Health Check:** http://127.0.0.1:8081/health

## Authentication APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/signup` | Register user and return JWT |
| POST | `/auth/login` | Login using username, password, and role |
| GET | `/auth/me` | Get authenticated user details |

### Signup Request

```json
{
  "username": "example_user",
  "password": "SecurePassword123!"
}
```

Signup automatically logs in the user by returning a JWT access token.

### Login Request

```json
{
  "username": "example_user",
  "password": "SecurePassword123!",
  "role": "user"
}
```

Supported roles:

- `user`
- `admin`

The submitted role must match the role stored in the database.

### API Response Format

All API responses follow:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

### JWT Authentication

After signup or login:

1. Copy `data.access_token`.
2. Open Swagger UI.
3. Click **Authorize**.
4. Enter the JWT token.
5. Call `GET /auth/me`.

## Database

SQLite is used for authentication persistence.

Database location:

```text
server/database/helpdesk.sqlite
```

The database is created automatically during initialization.

## Troubleshooting

### ModuleNotFoundError: No module named 'src'

Run commands from the `server` directory.

### ModuleNotFoundError: No module named 'server'

Use `src.` imports instead of `server.src.` when running from `server`.

### Admin seeding fails

Verify that:

- `src/scripts/seed_admins.py` exists.
- Admin credentials are configured in `.env`.
- Commands are executed from `server`.

### Port 8081 unavailable

Try another available port:

```bash
python -m uvicorn src.main:app --reload --host 127.0.0.1 --port 8082
```

## Security Notes

- Passwords are hashed using Argon2.
- JWT tokens expire after the configured duration.
- Public signup creates only normal users.
- Admin accounts are created using the seeding script.
- Protected endpoints require valid JWT authentication.
- Never commit secrets or SQLite database files.
- Use HTTPS, rate limiting, and database migrations for production deployment.

---

# RAG Module: Ingestion, Retrieval and Deletion

## Overview

ResolveIQ has a reusable RAG engine independent of where documents are stored. It accepts a unique document ID, the original filename, and actual file bytes. The engine extracts text, chunks it, embeds it, and stores searchable vectors in ChromaDB. It also retrieves relevant chunks and deletes vectors by document ID. This module **does not generate the final chatbot answer**.

## RAG Files

| File | Purpose |
|---|---|
| `src/config/rag_config.py` | Shared Gemini embedding model, LangChain text splitter, and persistent ChromaDB collection |
| `src/rag/ingestion.py` | PDF/TXT bytes to extracted text, chunks, embeddings, and vector records |
| `src/rag/retrieval.py` | Question to relevant passages with source metadata |
| `src/rag/deletion.py` | Remove all vectors for a document ID |
| `src/routes/rag_documents_upload_demo_testing.py` | Temporary demonstration API only; do not register alongside final `/documents` routes |

ChromaDB persists under `server/database/chroma_db/` and should be ignored by Git.

## RAG Dependencies and Settings

- `pymupdf` for PDF text extraction directly from bytes, without temporary files.
- `langchain-core` for `Document` objects.
- `langchain-text-splitters` for `RecursiveCharacterTextSplitter`.
- `langchain-google-genai` for Gemini text embeddings.
- `langchain-chroma` and `chromadb` for persistent vector indexing and retrieval.

Environment settings (in `.env`, not committed):

```env
GOOGLE_API_KEY=your_google_api_key
GOOGLE_EMBEDDING_MODEL=gemini-embedding-001
CHROMA_COLLECTION_NAME=resolveiq_knowledge
```

Current splitter settings: **800-character chunks**, **150-character overlap**. Default retrieval: **top 5**. The embedding model must stay consistent between ingestion and retrieval; changing it requires rebuilding the index.

## RAG Function Reference

### `ingest_document(document_id, filename, file_bytes)`

```python
from src.rag.ingestion import ingest_document

result = ingest_document(
    document_id=101,
    filename="VPN_Guide.pdf",
    file_bytes=file_bytes,
)
```

- `document_id`: unique SQLite document ID (integer), converted to a string in Chroma metadata.
- `filename`: actual PDF/TXT filename, used for type selection and citations.
- `file_bytes`: real binary file content, not a path or URL.

For PDFs, PyMuPDF reads the bytes in memory and extracts text page by page. For TXT, Python decodes UTF-8 text. Empty documents are rejected. LangChain splits the resulting `Document` objects, preserves filename and 1-based page metadata, and Chroma embeds and indexes the chunks. Chunk metadata also includes `chunk_index` and `version`.

Re-indexing the same ID writes new versioned chunk IDs before deleting old chunks. This avoids deleting old data before a failed embedding call, but it is **not fully atomic** if a process crashes or cleanup fails.

### `search_documents(question, top_k=5)`

```python
from src.rag.retrieval import search_documents

results = search_documents("How do I reset my VPN password?", top_k=5)
for item in results:
    print(item)
```

Returns a list of dictionaries containing `content`, `document_id`, `filename`, `page`, `chunk_index`, and `distance`. An empty collection returns `[]`; blank questions and `top_k` outside 1–20 are rejected. **Distance is a vector distance, not an answer-confidence percentage.** The future chatbot must check whether the retrieved evidence actually answers the question.

### `delete_document(document_id)`

```python
from src.rag.deletion import delete_document

result = delete_document(101)
```

Deletes matching chunks from ChromaDB only. Azure Blob deletion and SQLite record deletion are handled by the document-management API.

## How to Provide Bytes from Different Sources

### Local PDF or TXT

```python
from pathlib import Path
from src.rag.ingestion import ingest_document

path = Path("documents/VPN_Guide.pdf")  # Or a .txt file
result = ingest_document(101, path.name, path.read_bytes())
```

### FastAPI upload

```python
file_bytes = await file.read()
result = ingest_document(document.document_id, file.filename, file_bytes)
```

### Azure Blob re-indexing

```python
file_bytes = blob_client.download_blob().readall()
result = ingest_document(document.document_id, document.document_name, file_bytes)
```

`blob_client` and `document` come from the document-management integration. For an initial upload, **reuse the bytes FastAPI already read**; there is no need to download the file again from Azure.

## RAG Testing Already Observed

- TXT ingestion, retrieval and deletion succeeded.
- In-memory PDF ingestion and source metadata succeeded.
- Re-indexing the same document ID replaced the previous indexed content in the test.
- A real PDF uploaded through the temporary Swagger API created three chunks and was retrieved successfully.
- ChromaDB deletion returned no remaining chunks for the tested ID.

These are observed demo tests, **not a complete production test suite**. Persistence across independent restarts, concurrent re-indexing, and recovery after partial failures still need explicit verification.

---

# Document Management and Azure Blob Integration

## Current Scope and Status

The document-management backend has been designed and coded to connect SQLite document records, Azure Blob original-file storage, and the existing RAG engine. The final routes and uploader response changes were prepared; **full Azure + SQLite + RAG end-to-end success has not yet been confirmed in this conversation**.

| Component | Status |
|---|---|
| Existing JWT authentication and Admin authorization | Previously implemented |
| Azure Blob connection configuration | Implemented by teammate |
| Azure Blob upload and delete helpers | Implemented by teammate |
| RAG ingestion, retrieval, vector deletion | Implemented and separately tested |
| SQLAlchemy document model and repository | Code prepared; verify startup/database creation |
| Pydantic upload and response schemas | Code prepared |
| Final upload/list/detail/delete APIs | Code prepared; integration testing pending |
| Automatic RAG ingestion after Blob upload | Wired in route code; test pending |
| Filename duplicate prevention | Proposed repository/route checks; verify applied and tested |

## Document Management Files

```text
server/src/
├── config/
│   ├── db_config.py
│   ├── azure_blob_config.py
│   └── rag_config.py
├── helper/
│   └── azure_doc_upload.py
├── models/
│   ├── user_model.py
│   └── document_model.py
├── repositories/
│   ├── user_repositories.py
│   └── document_repository.py
├── schemas/
│   ├── response_schema.py
│   ├── user_schema.py
│   └── document_schema.py
├── routes/
│   ├── user.py
│   └── documents.py
└── rag/
    ├── ingestion.py
    ├── retrieval.py
    └── deletion.py
```

### `src/config/azure_blob_config.py`

Reads `AZURE_STORAGE_CONNECTION_STRING` and `AZURE_STORAGE_CONTAINER_NAME` from `.env`, initializes `BlobServiceClient`, and exposes `container_client`. Keep the container private and never commit connection strings.

### `src/helper/azure_doc_upload.py`

- `upload_document(file: UploadFile)` uploads a file stream under a UUID-based Blob name and returns `blob_name`, `original_filename`, `content_type`, `size_bytes`, `container_name`, `hosted_url`, `etag`, and `last_modified`.
- `delete_document(blob_name)` removes the specified Azure Blob object.

The Blob name is **not** the SQLite document ID. The SQLite record stores their relationship.

### `src/models/document_model.py`

The proposed `documents` table uses:

| Column | Meaning |
|---|---|
| `document_id` | SQLite-generated primary key |
| `document_name` | Original uploaded filename from `file.filename`; not typed separately |
| `document_description` | Description entered by Admin |
| `document_blob_name` | UUID-based Azure Blob object name |
| `document_hosted_url` | Blob URL (not necessarily publicly accessible) |
| `document_size` | Size in bytes |
| `document_container_name` | Azure container name |
| `document_status` | `Processing`, `Indexed`, `Failed` |
| `uploaded_by` | Foreign key to `users.id` |
| `uploaded_at` | Upload timestamp |

The `Document` model should define `uploader = relationship("User")` so responses can include the uploader's username and role without duplicating those fields in the database. Ensure `Document` is imported in `src/models/__init__.py` before `Base.metadata.create_all()` runs. `create_all()` does not migrate existing tables.

### `src/repositories/document_repository.py`

`DocumentRepository(db)` is responsible for:

- `create_document(document_name, document_description, uploaded_by)` with initial status `Processing`.
- `get_by_id(document_id)` and `get_all()`.
- `update_blob_details(document, blob_details)`.
- `update_status(document, status)`.
- `delete_document(document)`.
- `get_by_name(document_name)` if filename duplicate prevention is enabled.

**Check the actual file for a previous typo:** `get_all()` must have a valid return annotation and statement, for example:

```python
def get_all(self) -> list[Document]:
    statement = select(Document).order_by(Document.uploaded_at.desc())
    return list(self.db.scalars(statement).all())
```

### `src/schemas/document_schema.py`

`DocumentUploadRequest` validates the description (3–500 characters). The PDF/TXT file is supplied separately as FastAPI `UploadFile`, with the request sent as `multipart/form-data`.

`DocumentResponse` returns document metadata. `UploadedByResponse` contains `username` and `role`, while SQLite continues to store only the uploader's user ID. Do not declare `uploaded_by` twice in the schema.

### `src/routes/documents.py`

Admin-only routes use the existing `require_admin` dependency and `ApiResponse` wrapper:

| Method | Route | Purpose |
|---|---|---|
| POST | `/documents/upload` | Accept file and description; store original, index, update status |
| GET | `/documents` | List document metadata |
| GET | `/documents/{document_id}` | Retrieve one document's metadata |
| DELETE | `/documents/{document_id}` | Delete vectors, Azure Blob, and SQLite record |

The route should use `build_document_response(document)` in **upload, list, and detail** responses so `uploaded_by` is returned as `{ "username": "admin1", "role": "admin" }` rather than an integer.

Do not register both the temporary demo route and the final `/documents` route. `main.py` should import and register the final document router only.

## Upload Workflow (Current Synchronous Design)

1. Admin sends a PDF/TXT and `document_description` from React using `multipart/form-data` and an Admin JWT.
2. FastAPI validates the filename, extension, nonempty content, UTF-8 TXT or basic PDF header, and current **10 MB** size limit.
3. The route creates a SQLite document record with `Processing` status and gets its unique `document_id`.
4. It resets the upload stream and calls the Azure upload helper; the helper generates a UUID Blob name.
5. The route saves Blob metadata in SQLite.
6. It calls `ingest_document(document_id, filename, file_bytes)` automatically using the bytes already read from the request.
7. RAG extracts text, splits it, generates embeddings, and stores chunks in ChromaDB.
8. If indexing succeeds, SQLite status becomes `Indexed`. If an exception occurs, the route attempts to mark it `Failed` and reports an error.

**Note:** SQLite, Azure Blob and ChromaDB are separate systems; `db.rollback()` cannot undo an already committed Blob upload or vector index. The status field helps identify failures, but a retry/reconciliation workflow is still needed.

## Deletion Workflow

1. Validate Admin JWT and look up the SQLite document ID.
2. Call RAG `delete_document(document_id)` to remove indexed chunks.
3. Call Azure helper `delete_document(document_blob_name)` to remove the original file.
4. Delete the SQLite record.
5. Return success only if required operations succeed.

This is not atomic. If a step fails after an earlier deletion, the system may be partially deleted. Production should use retryable deletion states and idempotent cleanup.

## Duplicate Document Prevention

A duplicate upload was observed: uploading the same filename twice created document IDs `1` and `2`. The recommended simple rule is to reject a second document with the **same filename** using HTTP `409 Conflict` **before** creating a SQLite record or uploading to Azure.

Repository method:

```python
def get_by_name(self, document_name: str) -> Document | None:
    statement = select(Document).where(Document.document_name == document_name)
    return self.db.scalar(statement)
```

Route check, after validation and before `create_document()`:

```python
existing_document = repository.get_by_name(filename)
if existing_document:
    raise HTTPException(status_code=409, detail="Document already exists")
```

**Verify this code was actually added and tested.** A filename check is not a complete concurrent-duplicate guarantee. For a production system, clean existing duplicates and add a database unique constraint, and optionally use a SHA-256 content hash to detect identical files under different names. A same-name file with changed content is currently rejected unless an explicit update/re-index workflow is introduced.

## How to Verify in Swagger

Start from `server/`:

```powershell
python -m uvicorn src.main:app --reload --reload-dir src --host 127.0.0.1 --port 8081
```

1. Call `POST /auth/login` as Admin and copy `data.access_token`.
2. Click **Authorize** in Swagger and enter only the JWT value.
3. Call `POST /documents/upload` with `document_description` and a real PDF/TXT file.
4. Confirm a unique SQLite `document_id`, Blob metadata, and `Indexed` status.
5. Call `GET /documents` and `GET /documents/{document_id}`; confirm uploader `username` and `role`.
6. Call `search_documents()` with a question covered by the uploaded document; confirm source metadata.
7. Upload the same filename again and confirm HTTP 409 **if duplicate prevention was added**.
8. Call `DELETE /documents/{document_id}`; confirm the SQLite record, Azure Blob and Chroma vectors are removed.
9. Check failure behavior if Azure upload or embedding generation fails; confirm `Failed` status and a clear error.

These are **verification steps**, not claims that the final integrated routes have passed all tests.

---

# Production Scaling and Future Scope

## Current Limits

- PDF/TXT only, up to **10 MB** per upload.
- Synchronous ingestion inside the FastAPI request.
- Full file bytes read into memory.
- Simple Admin-only document management; current project scope assumes one active Admin.
- Text extraction from readable PDFs; image-only scanned PDFs may need OCR.
- Persistent local ChromaDB directory, suitable for a single application instance or controlled demo.
- No distributed job queue, resumable ingestion, or cross-storage transaction.

## Recommended Architecture for Large Documents

**React → Streaming/Chunked Upload → Azure Blob → SQLite Pending Record → Queue → Background RAG Worker → ChromaDB → SQLite Status Update**

For a much larger PDF, for example **500 MB or 2,000 pages**:

1. **Stream/chunk upload:** Avoid reading the entire file into FastAPI memory; upload it to Azure Blob in chunks.
2. **Queue the work:** Create an ingestion job in Azure Service Bus or another reliable queue, then return a document ID immediately.
3. **Background worker:** A separate worker downloads/processes the file page by page, rather than blocking the upload request.
4. **Batch embeddings:** Send chunks in manageable batches (for example 50–100 chunks, adjusted to model token/rate limits), rather than one huge request.
5. **Retry and checkpoint:** Retry transient API failures and resume processing without creating duplicate vectors.
6. **Status and progress:** Track `Pending → Processing → Indexed` or `Failed`, plus pages/chunks completed, in SQLite.
7. **Index versioning:** Publish a new index version only after successful ingestion, then clean up old vectors.
8. **Scalable vector storage:** For multi-instance deployments, use a properly deployed shared Chroma service or a managed vector database rather than independent local Chroma folders.

### Additional Production Improvements

- Database migrations using Alembic instead of relying on `create_all()` for schema changes.
- Database uniqueness and optional SHA-256 checks for duplicate content.
- Authenticated document viewing/download, private Blob containers, and short-lived SAS URLs where needed.
- Stronger file-type validation, malware scanning, upload quotas and rate limiting.
- Structured logs, monitoring, trace IDs, and operational alerts.
- Idempotent upload/deletion jobs and reconciliation of SQLite, Blob and Chroma states after partial failures.
- A deliberate document update/re-index API rather than treating every upload as a new document.
- OCR for scanned PDFs, plus configurable text extraction and chunking.
- Retrieval quality evaluation, answerability checks, citations, prompt-injection defenses, and safe ticket fallback in the future chatbot.
- Tests for concurrent requests, persistence after restart, large files, corrupt PDFs, rate limits, and failure recovery.

## SME Answer: How Will ResolveIQ Handle Large PDFs?

> Currently, ResolveIQ accepts PDF and TXT documents up to 10 MB and processes them synchronously. For larger documents, we would upload the file to Azure Blob in chunks and create a background ingestion job. A worker would extract text page by page, generate embeddings in batches, and index them in ChromaDB. SQLite would track progress and failures, while retries and checkpoints would make the process reliable without blocking the Admin's upload request.

## Ownership and Integration Summary

- **Authentication:** Existing teammate implementation, kept unchanged.
- **Azure Blob:** Teammate's connection and upload/delete helpers.
- **RAG:** PyMuPDF + LangChain + Gemini embeddings + ChromaDB ingestion/retrieval/deletion.
- **Document management:** SQLAlchemy model/repository, Pydantic schemas, Admin-only FastAPI routes coordinating Azure + RAG.
- **Next major feature:** Employee AI chatbot using retrieved approved documents, citations, optional screenshots, safe fallback, and ticket creation.

**Engineering principle:** Keep code simple and easy to explain, but clearly distinguish demo-ready functionality from production hardening and verified behavior.


---

# ResolveIQ Backend Development Update
## AI Agent, RAG Integration, Screenshot Understanding & Ticket Management
**Date:** 28 December 2026

## 1. Overview

This development phase focused on integrating the existing RAG system with a Gemini-powered LangChain AI agent and the FastAPI backend.

ResolveIQ now supports:

- AI-powered IT helpdesk conversations.
- Retrieval-Augmented Generation (RAG) using approved IT documents.
- AI-controlled knowledge-base searches.
- Persistent multi-turn chat conversations.
- Screenshot understanding using Gemini's multimodal capabilities.
- Conversational support-ticket creation with employee confirmation.
- Automatic ticket-priority classification.
- RAG source extraction and persistence.
- Admin ticket resolution notes.

The implementation reuses existing authentication, SQLAlchemy repositories, Azure Blob Storage helpers, ticket management, and ChromaDB functionality.

---

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| FastAPI | REST API development |
| LangChain | AI agent orchestration and tool integration |
| Google Gemini | AI responses, screenshot understanding, and structured ticket extraction |
| LangChain `create_agent()` | Tool-calling agent |
| LangChain `@tool` | Exposing RAG retrieval to Gemini |
| Pydantic | API validation and structured AI output |
| ChromaDB | Persistent vector storage |
| Gemini Embeddings | Semantic document retrieval |
| SQLAlchemy | Database models and repositories |
| SQLite | Users, chat history, tickets, and document metadata |
| Azure Blob Storage | Knowledge-base documents and chat screenshots |
| PyMuPDF | PDF text extraction |
| JWT | Authentication and access control |

---

## 3. Gemini-Powered Helpdesk Agent

**File:** `server/src/agent/helpdesk_agent.py`

The helpdesk agent uses `ChatGoogleGenerativeAI` and LangChain's `create_agent()`.

```python
llm = ChatGoogleGenerativeAI(
    model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
    temperature=0,
)

helpdesk_agent = create_agent(
    model=llm,
    tools=[search_knowledge_base],
    system_prompt=SYSTEM_PROMPT,
)
```

### Responsibilities

The agent:

1. Understands employee IT-related questions.
2. Decides when knowledge-base retrieval is required.
3. Selects RAG search arguments.
4. Generates answers using retrieved documents.
5. Understands previous conversation context.
6. Processes optional screenshots.
7. Offers ticket creation when appropriate.
8. Requests confirmation before creating tickets.

The RAG tool is available directly to the agent.

Ticket creation is executed separately by the authenticated backend after conversational approval.

This avoids unrestricted ticket creation by the language model.

---

## 4. RAG Tool Integration

**File:** `server/src/tools/rag_tools.py`

The existing RAG retrieval function was exposed as a LangChain tool.

```python
from langchain_core.tools import tool

from src.rag.retrieval import search_documents


@tool("search_knowledge_base")
def search_knowledge_base(
    question: str,
    top_k: int = 5,
    title: str | None = None,
) -> list[dict]:
    """Search approved IT documents for relevant information."""

    return search_documents(
        question=question,
        top_k=top_k,
        title=title,
    )
```

### Retrieval Workflow

1. Employee submits a question.
2. Gemini determines whether RAG retrieval is required.
3. Gemini generates an appropriate search query.
4. Gemini selects `top_k` and optional document-title filtering.
5. The RAG tool calls `search_documents()`.
6. ChromaDB retrieves semantically relevant document chunks.
7. Retrieved content and metadata are returned to Gemini.
8. Gemini generates an answer using the retrieved information.

### Supported Arguments

| Argument | Description |
|---|---|
| `question` | Semantic retrieval query |
| `top_k` | Number of chunks to retrieve |
| `title` | Optional exact document filename filter |

The existing ingestion, retrieval, and deletion implementations remain unchanged.

---

## 5. AI Chat API Integration

**Updated file:** `server/src/routes/chat.py`

The existing endpoint was extended:

`POST /chat/sessions/{session_id}/messages`

No separate AI chat endpoint was introduced.

### Request

The endpoint accepts multipart form data:

| Parameter | Type | Description |
|---|---|---|
| `session_id` | Integer | Chat session identifier |
| `chat_content` | String | Employee's question |
| `file` | Optional UploadFile | PNG/JPEG screenshot |

### Processing Workflow

```text
Employee Message
       |
       v
JWT Authentication
       |
       v
Session Ownership Verification
       |
       v
Load Previous Conversation History
       |
       v
Validate and Upload Optional Screenshot
       |
       v
Save Employee Message
       |
       v
Check Pending Ticket Confirmation
       |
       +------------------------------+
       |                              |
       v                              v
Normal AI Conversation        Approved Ticket Creation
       |                              |
       v                              v
Gemini Agent                  Existing Ticket Tool
       |                              |
       v                              v
RAG Retrieval                 Priority Classification
       |                              |
       v                              v
AI Answer                     SQLite Ticket
       |                              |
       +---------------+--------------+
                       |
                       v
              Save AI Response
                       |
                       v
              Return Chat Response
```

The response includes:

- Saved employee message.
- Saved AI response.
- RAG source references, when available.

---

## 6. Persistent Multi-Turn Conversation History

The existing `ChatSession`, `Chat`, and `ChatRepository` components were reused.

Previously, the agent received only the latest employee question.

The updated implementation loads previous messages from the session and sends them to Gemini in chronological order.

### Role Conversion

| Database Role | LangChain Role |
|---|---|
| `user` | `user` |
| `ai` | `assistant` |

### Example

```text
Employee: How do I configure VPN?

AI: Provides approved VPN configuration instructions.

Employee: What should I do if that doesn't work?

AI: Understands that the follow-up refers to VPN configuration.
```

Both employee and AI messages are saved in SQLite.

Session ownership is verified using the authenticated employee ID.

---

## 7. Screenshot Understanding

**Updated files:**

- `server/src/routes/chat.py`
- `server/src/agent/helpdesk_agent.py`

The existing Azure screenshot-upload functionality was extended to support Gemini multimodal input.

### Workflow

1. Employee submits a question and optional screenshot.
2. FastAPI validates the uploaded screenshot.
3. Screenshot bytes are read.
4. The file pointer is reset before Azure upload.
5. The screenshot is uploaded to Azure Blob Storage.
6. The hosted URL is stored in the chat message's `doc_link`.
7. Screenshot bytes are encoded using Base64.
8. Gemini receives the question and screenshot together.
9. Gemini examines visible error messages and technical details.
10. The agent uses the information for RAG retrieval when appropriate.
11. The AI response is saved in SQLite.

### Validation

- Supported formats: PNG and JPEG.
- Maximum size: 5 MB.
- Empty screenshots are rejected.
- Unsupported MIME types are rejected.
- Basic PNG/JPEG file-signature validation is performed.

### Example

```text
Employee:
Why am I getting this VPN connection error?

Attachment:
VPN error screenshot

AI:
Examines the screenshot, identifies visible error information,
searches approved documentation, and provides guidance.
```

Currently, screenshots are sent to Gemini during the request in which they are uploaded.

Previous screenshots are not automatically reattached to subsequent requests.

---

## 8. Conversational Ticket Creation

**Existing tool:** `server/src/tools/tickets_tools.py`

The chatbot supports ticket creation through natural-language confirmation.

### Example

```text
Employee:
Create a ticket because my laptop keyboard is not working.

AI:
Would you like me to create a support ticket?

Employee:
Sure.

Backend:
Validates the approval and invokes the ticket creation tool.

AI:
Your support ticket has been created successfully.
Ticket ID: 105
Category: Hardware
Priority: Medium
Status: Open
```

The ticket details above are illustrative.

### Approval Handling

The implementation supports natural confirmation messages such as:

- Yes
- Sure
- Okay
- Go ahead
- Please do
- Create it

Approval is evaluated against the immediately preceding AI ticket proposal.

Unrelated affirmative messages do not automatically authorize ticket creation.

### Ticket Detail Extraction

**Function:** `prepare_ticket_details()`

Gemini structured output is used to extract:

- Approval decision.
- Ticket title.
- Ticket description.
- Ticket category.

Supported categories:

- Hardware
- Software
- Network
- Other

### Security

The ticket tool receives the authenticated employee ID from FastAPI:

```python
user_id=current_user.id
```

The model cannot choose another employee's user ID.

No separate ticket-confirmation endpoint is required.

---

## 9. Automatic Ticket Priority Classification

The existing ticket-priority classification functionality was reused.

### Workflow

1. Employee confirms ticket creation.
2. Gemini extracts the ticket details.
3. The ticket tool validates the details.
4. The priority policy PDF is downloaded from Azure Blob Storage.
5. PyMuPDF extracts the policy text.
6. Gemini classifies priority using the supplied policy.
7. The ticket is persisted using `TicketRepository`.

### Supported Priorities

- Low
- Medium
- High

Priority classification uses the approved policy rather than hardcoded category-based rules.

---

## 10. RAG Source Extraction and Persistence

**New helper:** `server/src/helper/rag_sources_ext.py`

**Updated files:**

- `server/src/models/chat_model.py`
- `server/src/schemas/chat_schema.py`
- `server/src/repositories/chat_repository.py`
- `server/src/routes/chat.py`

### Source Extraction

The backend examines LangChain `ToolMessage` results produced by RAG retrieval.

It extracts:

- Document ID.
- Filename.
- Page number.

Duplicate references are removed.

### Example

```json
[
  {
    "document_id": 12,
    "filename": "VPN_Guide.pdf",
    "page": 3
  }
]
```

### Database Persistence

The existing `Chat` model was extended with a JSON column:

```python
sources = Column(
    JSON,
    default=list,
    nullable=False,
)
```

The repository accepts optional source metadata and stores it with AI messages.

### Benefits

- Source references are associated with individual AI messages.
- Sources can be retrieved when reopening chat sessions.
- Multiple document references are stored without an additional table.
- User messages and ticket confirmations can have empty source lists.

### Limitation

Retrieved source references identify documents returned by RAG.

They do not independently guarantee that every statement in the generated answer is supported by those documents.

---

## 11. Admin Ticket Resolution Notes

**Updated files:**

- `server/src/schemas/ticket_schema.py`
- `server/src/routes/tickets.py`

The existing Admin ticket-update endpoint now accepts optional resolution notes.

### Example Request

```json
{
  "status": "Resolved",
  "resolution_notes": "VPN configuration was corrected. Please restart the VPN client."
}
```

### Functionality

Administrators can:

- Update ticket status.
- Add optional resolution notes.
- Save resolution information in the existing ticket record.

Employees can retrieve resolution notes through the existing ticket-detail API.

No new database table or endpoint was introduced.

---

## 12. Files Added and Modified

### New Files

| File | Purpose |
|---|---|
| `src/agent/helpdesk_agent.py` | Gemini agent and ticket approval processing |
| `src/agent/__init__ package initialization |
| `src/tools/rag_tools.py` | LangChain RAG retrieval tool |
| `src/helper/rag_sources_ext.py` | Source extraction helper |

### Modified Files

| File | Changes |
|---|---|
| `src/routes/chat.py` | AI chat, history, screenshots, ticket approval, citations |
| `src/models/chat_model.py` | JSON sources column |
| `src/schemas/chat_schema.py` | Chat response and source schemas |
| `src/repositories/chat_repository.py` | Citation persistence |
| `src/routes/tickets.py` | Admin resolution notes |
| `src/schemas/ticket_schema.py` | Resolution-note validation |
| `src/models/__init__.py` | Model import updates |
| `server/requirements.txt` | Required AI agent dependencies |

---

## 13. API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/chat/sessions` | Create chat session |
| GET | `/chat/sessions` | List employee sessions |
| GET | `/chat/sessions/{session_id}` | Retrieve session history |
| POST | `/chat/sessions/{session_id}/messages` | Send question and receive AI response |
| DELETE | `/chat/sessions/{session_id}` | Delete chat session |
| PATCH | `/tickets/{ticket_id}` | Update ticket status and resolution notes |

The chat endpoints use existing JWT authentication and session ownership checks.

---

## 14. Manual Testing

The following workflows were tested using FastAPI Swagger UI.

### AI Chat

- Text-based RAG question answering.
- Multi-turn conversation history.
- AI response persistence.
- Chat session ownership.

### Screenshots

- PNG screenshot processing.
- JPEG screenshot processing.
- Azure screenshot upload.
- Gemini screenshot understanding.
- Unsupported file rejection.
- Screenshot size validation.

### Tickets

- Direct ticket requests.
- Conversational approval.
- Ticket creation.
- Priority classification.
- Ticket confirmation persistence.
- Admin resolution notes.

### Citations

- Retrieval of source metadata.
- Source extraction from RAG tool results.
- Source persistence in SQLite.
- Source references in chat responses.

---

## 15. Remaining Improvements

### High Priority

**1. Reliable RAG Fallback**

Add stronger evidence validation to prevent unsupported company-specific answers when approved documentation is unavailable or insufficient.

**2. Duplicate Ticket Prevention**

Introduce persistent idempotency handling to prevent duplicate tickets caused by retries or simultaneous confirmation requests.

### Medium Priority

**3. Screenshot Context Persistence**

Store a concise AI-generated screenshot summary in the existing `Chat` model.

This will allow future conversations and ticket creation to reuse relevant screenshot information without processing the original image again.

This feature is deferred and is not part of the current implementation.

**4. Azure Screenshot Cleanup**

Safely remove unused screenshots from Azure Blob Storage when their associated chat sessions are deleted.

**5. Document Viewing and Downloading**

Verify and, if necessary, extend authenticated document-access functionality.

### Integration

- React frontend integration.
- End-to-end application testing.
- Additional reliability improvements.

---

## 16. Conclusion

This development phase integrated the existing RAG functionality with a Gemini-powered LangChain helpdesk agent.

ResolveIQ now supports conversational knowledge-base assistance, screenshot understanding, persistent chat history, RAG source references, and ticket creation through natural-language confirmation.

The implementation reuses existing backend components and avoids unnecessary additional agents, endpoints, and database tables.

Future development will focus on stronger answer grounding, ticket-creation reliability, screenshot lifecycle management, and frontend integration.

---
