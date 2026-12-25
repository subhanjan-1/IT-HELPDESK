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


### 5. Start the FastAPI server


```bash
python -m uvicorn src.main:app --reload --host 127.0.0.1 --port 8081
```


## API Documentation


Once the server starts, open:


- **Swagger UI:** http://127.0.0.1:8081/docs 
- **OpenAPI JSON:** http://127.0.0.1:8081/openapi.json 
- **Health Check:** http://127.0.0.1:8081/health 


## Uploading files to Azure Blob Storage

There is a demo `POST /upload` route in `src/main.py` for checking that uploads reach Azure Blob Storage. Send the request as **multipart form data** with a file field named `file` (not as JSON). You can try it from Swagger UI at `/docs` by opening `POST /upload` and choosing a file.

Install the multipart parser if it is not already installed:

```bash
python -m pip install python-multipart
```

The route calls `upload_document` from `src/helper/azure_doc_upload.py`. Any route that receives a FastAPI `UploadFile` can call the same helper; it uploads the file and returns metadata:

```python
from fastapi import File, UploadFile

from src.helper.azure_doc_upload import upload_document


@app.post("/some-route")
def some_route(file: UploadFile = File(...)):
    upload_metadata = upload_document(file)
    # Continue the route's work using upload_metadata.
    return upload_metadata
```

The helper accepts any file type and uploads the complete file without checking its extension. The response includes the generated blob name, original filename, content type, size, container, URL, ETag, and last modified time. For example:

```json
{
  "success": true,
  "message": "File uploaded successfully",
  "data": {
    "blob_name": "196ca2e4f4474dac93ccc509762f9d32.pdf",
    "original_filename": "hr_policy.pdf",
    "content_type": "application/pdf",
    "size_bytes": 37741,
    "container_name": "submissive",
    "hosted_url": "https://subhojitblobstorage01.blob.core.windows.net/submissive/196ca2e4f4474dac93ccc509762f9d32.pdf",
    "etag": "\"0x8DF6245C7BFFD04\"",
    "last_modified": "2026-12-25T05:13:15Z"
  }
}
```

The container is private, so the `hosted_url` identifies the blob but does not grant public access to it. Use authorized access or a time-limited SAS URL when a user needs to open or download the file.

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

# RAG Document Ingestion, Retrieval and Deletion

This section documents the RAG functionality added to ResolveIQ. The existing authentication, user models, and login APIs remain unchanged. The new code adds document processing, vector indexing, searching, and vector deletion. `src/main.py`, `requirements.txt`, `.env.example`, and `.gitignore` were also updated for integration and configuration.

## 1. What Is Implemented?

- Accept PDF or TXT **file bytes** and a document ID.
- Extract PDF text directly from memory using **PyMuPDF**, without temporary files.
- Decode TXT files as UTF-8 (including UTF-8 BOM).
- Convert extracted text into LangChain `Document` objects with source metadata.
- Split text using `RecursiveCharacterTextSplitter` (800 characters, 150 overlap).
- Generate text embeddings using Google's `gemini-embedding-001` embedding model.
- Store chunks and metadata in persistent **ChromaDB** using `langchain-chroma`.
- Search the knowledge base and return relevant text, filenames, page numbers, chunk indices, and vector distances.
- Re-index an existing document ID by writing a new version of its chunks and then removing the previous chunks.
- Delete all indexed chunks belonging to a given document ID.

**Not implemented here:** LLM answer generation, citation verification, ticket fallback, Azure Blob integration, SQLite document records, or a complete production document-management API. Those are separate integration tasks.

## 2. Files and Responsibilities

```text
server/
├── src/
│   ├── config/
│   │   ├── db_config.py                 # Existing SQLite configuration
│   │   └── rag_config.py                # Gemini embeddings, splitter, ChromaDB
│   ├── rag/
│   │   ├── __init__.py
│   │   ├── ingestion.py                 # PDF/TXT bytes -> indexed chunks
│   │   ├── retrieval.py                 # Question -> relevant chunks
│   │   └── deletion.py                  # Document ID -> remove vectors
│   ├── routes/
│   │   └── rag_documents_upload_demo_testing.py  # Temporary demo API
│   └── main.py                          # Registers demo router
├── database/
│   ├── helpdesk.sqlite                  # Existing relational database
│   └── chroma_db/                       # Persistent ChromaDB files
├── .env
└── requirements.txt
```

| File | What it does |
|---|---|
| `src/config/rag_config.py` | Reads RAG settings, initializes the Gemini embedding model, persistent Chroma collection, and shared text splitter. |
| `src/rag/ingestion.py` | Extracts PDF/TXT text from bytes, splits it, attaches metadata, and indexes it. |
| `src/rag/retrieval.py` | Searches indexed chunks using a text question and returns evidence and metadata. |
| `src/rag/deletion.py` | Finds chunks by document ID and removes them from ChromaDB. |
| `src/routes/rag_documents_upload_demo_testing.py` | Temporary Admin-protected FastAPI upload and delete routes used to verify integration. **Not the final document API.** |

The vector database is stored under `server/database/chroma_db/`. Do not commit its generated files to Git.

## 3. Configuration and Dependencies

Install the project's existing requirements from `server/`:

```powershell
python -m pip install -r requirements.txt
```

The RAG module uses `langchain-core`, `langchain-text-splitters`, `langchain-google-genai`, `langchain-chroma`, `chromadb`, and `pymupdf`. The demo file-upload route also needs `python-multipart`.

Add these settings to `server/.env` (keep the existing JWT and Admin settings):

```env
GOOGLE_API_KEY=your_google_api_key
GOOGLE_EMBEDDING_MODEL=gemini-embedding-001
CHROMA_COLLECTION_NAME=resolveiq_knowledge
```

- Use the **same embedding model and collection** for ingestion and retrieval.
- If the embedding model changes, rebuild the document vectors; do not mix incompatible embeddings in one collection.
- Keep API keys in `.env`, not in source code or Git.
- The ChromaDB directory is created automatically when the configuration is loaded.

## 4. Main RAG Functions

### A. `ingest_document(document_id, filename, file_bytes)`

Import:

```python
from src.rag.ingestion import ingest_document
```

Inputs:

| Parameter | Meaning | Example |
|---|---|---|
| `document_id` | Unique application document ID, eventually generated by SQLite | `101` |
| `filename` | Original filename, including `.pdf` or `.txt` | `VPN_Guide.pdf` |
| `file_bytes` | Actual file contents as Python `bytes` | `await file.read()` |

Example:

```python
result = ingest_document(
    document_id=101,
    filename="VPN_Guide.pdf",
    file_bytes=file_bytes,
)
print(result)
```

Illustrative response:

```json
{
  "document_id": 101,
  "filename": "VPN_Guide.pdf",
  "chunks_created": 3,
  "message": "Document indexed successfully"
}
```

Internally, it:

1. Checks the filename extension (`.pdf` or `.txt`).
2. For PDF, opens the bytes with `pymupdf.open(stream=file_bytes, filetype="pdf")` and extracts text page by page.
3. For TXT, decodes bytes with `utf-8-sig`.
4. Creates LangChain `Document` objects with `document_id`, `filename`, and 1-based `page` metadata. TXT uses page `1` as a placeholder.
5. Rejects documents with no readable text.
6. Splits text into chunks using the configured splitter.
7. Adds `chunk_index` and a generated `version` to chunk metadata.
8. Adds the chunks to ChromaDB. The configured embedding model generates their vectors automatically.
9. Removes the previously indexed chunks for the same document ID after new chunks have been added.

Chunk IDs are versioned, for example `101_6aec035a_0`. Reusing a document ID **replaces its existing indexed content**. For separate documents, always use separate IDs.

**Current limitation:** The replacement is safer than deleting first, but is not fully atomic. If a process crashes or cleanup fails, both versions may temporarily remain. Avoid overlapping updates to the same document in the current demo.

### B. `search_documents(question, top_k=5)`

Import and use:

```python
from src.rag.retrieval import search_documents

results = search_documents(
    question="How do I reset my VPN password?",
    top_k=5,
)

for item in results:
    print(item)
```

It validates the question, creates a question embedding, and searches ChromaDB. `top_k` must be between 1 and 20; an empty question is rejected. If the collection is empty, it returns `[]`.

Each returned dictionary contains:

```json
{
  "content": "Relevant text from the document...",
  "document_id": "101",
  "filename": "VPN_Guide.pdf",
  "page": 2,
  "chunk_index": 0,
  "distance": 0.48
}
```

The example values are illustrative. **Distance is not a confidence percentage.** Smaller distances generally mean closer vector matches, but a close match does not prove the text answers the question. The future chatbot must check answerability and generate a grounded response or safe fallback.

### C. `delete_document(document_id)`

Import and use:

```python
from src.rag.deletion import delete_document

result = delete_document(101)
print(result)
```

It finds all ChromaDB chunks whose metadata has `document_id="101"`, deletes those vector records, and returns a count. If no chunks exist, it returns a zero-deletion result.

**This function only deletes vectors.** It does not delete an Azure Blob file or a SQLite document record. The final document-management API must coordinate all three.

## 5. Using RAG with Different Document Sources

The RAG function accepts **bytes**, not a local path or Blob URL. Only the way we obtain those bytes changes.

### A. Local PDF

From the `server/` directory, with a PDF stored at `documents/VPN_Guide.pdf`:

```python
from pathlib import Path
from src.rag.ingestion import ingest_document

path = Path("documents/VPN_Guide.pdf")
result = ingest_document(
    document_id=101,
    filename=path.name,
    file_bytes=path.read_bytes(),
)
print(result)
```

### B. Local TXT

```python
from pathlib import Path
from src.rag.ingestion import ingest_document

path = Path("documents/Password_Reset.txt")
result = ingest_document(
    document_id=102,
    filename=path.name,
    file_bytes=path.read_bytes(),
)
print(result)
```

The same ingestion function handles both extensions. No temporary PDF/TXT files are created by the RAG module.

### C. File uploaded to FastAPI

In an existing Admin-protected route, the integration is simply:

```python
file_bytes = await file.read()

result = ingest_document(
    document_id=document.id,  # Real ID created in SQLite
    filename=file.filename,
    file_bytes=file_bytes,
)
```

The actual upload endpoint must validate file type, size, and content and ensure the current user is an Admin. `document` in this example is a record created by the future document-management module.

### D. Azure Blob Storage: Initial upload

**Recommended workflow:** React uploads the file to FastAPI. FastAPI reads the bytes once, saves the original to Azure Blob, then automatically calls RAG ingestion using the **same bytes already in memory**. No second Blob download is needed.

```python
file_bytes = await file.read()

# Your document-management code creates a SQLite record first.
# Azure upload function is provided by the Blob module.
blob_path = upload_to_azure(
    document_id=document.id,
    filename=file.filename,
    file_bytes=file_bytes,
)

result = ingest_document(
    document_id=document.id,
    filename=file.filename,
    file_bytes=file_bytes,
)
```

`upload_to_azure` is a **placeholder integration function**, not a function supplied by the RAG module. Azure upload does not consume or erase `file_bytes`.

### E. Azure Blob Storage: Later re-indexing

If a file already exists only in Azure, download its bytes using the Azure Blob SDK or your friend's Blob service:

```python
file_bytes = blob_client.download_blob().readall()

result = ingest_document(
    document_id=document.id,
    filename=document.filename,
    file_bytes=file_bytes,
)
```

`blob_client` and `document` are supplied by the Azure/document-management code. This is useful for retries, recovering an index, or rebuilding embeddings.

## 6. SQLite, Azure Blob, and ChromaDB: Who Stores What?

| System | Stores |
|---|---|
| SQLite | Document ID, original filename, Blob path, indexing status, upload timestamp |
| Azure Blob Storage | Original PDF/TXT file bytes |
| ChromaDB | Extracted text chunks, embeddings, document ID, filename, page, version, chunk index |

The **application document ID comes from SQLite**, not Azure Blob. A Blob name/path identifies the stored object but is not the primary application ID.

Suggested `Documents` table fields for the document-management module:

| Field | Purpose |
|---|---|
| `id` | Unique integer primary key |
| `filename` | Original uploaded filename |
| `blob_path` | Private Azure Blob object location |
| `status` | `Processing`, `Indexed`, or `Failed` |
| `uploaded_at` | Upload timestamp |

Use the same ID in all systems: SQLite `id=101`, Blob path such as `documents/101/VPN_Guide.pdf`, and Chroma metadata `document_id="101"`.

## 7. How to Connect the Final Document API

The document-management module should implement the following workflow:

### Upload and automatic indexing

1. Verify Admin JWT and validate PDF/TXT upload.
2. Read the uploaded file once as `file_bytes`.
3. Create a SQLite document record with status `Processing`; obtain its generated `id`.
4. Upload the original file to Azure Blob and save its Blob path.
5. Call `ingest_document(document.id, filename, file_bytes)` automatically after Blob upload succeeds.
6. If indexing succeeds, mark the SQLite record `Indexed` and return success.
7. If upload/indexing fails, mark it `Failed`, report the error, and allow retry/recovery. Do not claim the document is searchable until indexing succeeds.

### Delete

1. Verify Admin JWT and find the document record in SQLite.
2. Call `delete_document(document.id)` to remove its vectors.
3. Remove the corresponding Azure Blob file and update/delete the SQLite record.
4. Handle partial failures and retries; do not report full deletion if a required step failed.

### Search for the future AI chatbot

```python
from src.rag.retrieval import search_documents

passages = search_documents("How do I configure VPN?", top_k=5)
```

The chatbot should use the returned passages as evidence for Gemini answer generation, show supporting document references, and offer ticket creation when no approved guidance supports an answer. Azure Blob does not need to be downloaded on every question because ChromaDB already stores searchable text chunks.

## 8. Temporary Demo Upload/Delete API

`src/routes/rag_documents_upload_demo_testing.py` was added to demonstrate the RAG integration in Swagger. It uses the existing `require_admin` dependency and response format. Its endpoints are:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/documents/upload` | Accept PDF/TXT bytes and call `ingest_document` |
| `DELETE` | `/documents/{document_id}` | Call `delete_document` for indexed vectors |

**Important:** The demo upload route uses the fixed `DEMO_DOCUMENT_ID = 999`. Each new demo upload replaces the previous indexed content for that ID. It does not create SQLite document records or upload originals to Azure. Do **not** treat it as the final production API. Remove or replace the demo route when the real document-management routes are integrated, to avoid conflicting `/documents` endpoints.

To try it:

1. Start FastAPI from `server/`.
2. Open Swagger UI at `http://127.0.0.1:8081/docs`.
3. Log in through `/auth/login` with an Admin account.
4. Copy `data.access_token`, click **Authorize**, and paste the token (Swagger adds `Bearer` automatically).
5. Upload a PDF/TXT through `POST /documents/upload`.
6. Search ChromaDB using `search_documents(...)` in a local Python script.
7. Delete the demo vectors using `DELETE /documents/999`.

If the upload endpoint fails at startup with `Form data requires "python-multipart"`, install the package and add it to requirements:

```powershell
python -m pip install python-multipart
```

For local development, avoid watching the virtual environment during reload:

```powershell
python -m uvicorn src.main:app --reload --reload-dir src --host 127.0.0.1 --port 8081
```

## 9. What We Tested

The following checks were completed successfully during development:

- TXT ingestion, retrieval, and vector deletion.
- PDF ingestion directly from in-memory bytes using PyMuPDF.
- PDF retrieval with source filename, page, and chunk metadata.
- Re-indexing the same document ID with updated content; old chunks were replaced in the observed test.
- Admin-authenticated real PDF upload through FastAPI/Swagger.
- Semantic retrieval of all three indexed chunks from `POL-001_comprehensive_motor_policy.pdf` (demo document ID `999`).
- Deletion returned zero remaining vectors for the test document.

**Not yet fully verified:** persistence across separate process restarts, failure recovery, concurrent updates, and integration with the final SQLite/Azure document-management module. These need additional checks before production deployment.

## 10. Known Limits and Integration Notes

- Scanned/image-only PDFs may not contain extractable text. OCR is not part of this initial implementation.
- `search_documents()` returns evidence, **not** a final AI-generated answer or an answerability decision.
- Vector distances are not confidence scores; do not treat a low distance as proof of a correct answer.
- Ingestion and deletion currently use synchronous functions. Large documents or slow embedding calls may increase upload response time.
- Re-indexing writes new vectors before deleting old ones, but this is not a cross-system transaction. Partial failures can leave extra or missing state; track document status in SQLite.
- The current demo assumes controlled uploads. Multiple overlapping updates to the same document need coordination before scaling.
- Keep the embedding model consistent. Rebuild the collection if switching embedding models.
- Avoid exposing ChromaDB files, private Blob paths, credentials, or uploaded employee screenshots publicly.
- The real document-management module must validate uploads, enforce Admin authorization, and coordinate SQLite, Azure Blob, and ChromaDB results.

## 11. Quick Integration Reference

```python
from src.rag.ingestion import ingest_document
from src.rag.retrieval import search_documents
from src.rag.deletion import delete_document

# Index PDF or TXT bytes from local storage, FastAPI, or Azure Blob
index_result = ingest_document(document_id=101, filename="VPN_Guide.pdf", file_bytes=file_bytes)

# Search indexed approved documentation
passages = search_documents(question="How do I connect to VPN?", top_k=5)

# Remove vectors belonging to a document
delete_result = delete_document(document_id=101)
```

**Integration rule:** The RAG module only needs a stable document ID, filename, and bytes. It does not need to know how the original file was uploaded or stored. The document-management module owns SQLite records, Azure Blob operations, Admin access, and indexing status.
