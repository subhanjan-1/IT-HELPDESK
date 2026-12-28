# GenAI IT Helpdesk Assistant — Part-Wise Implementation Plan

> **Scope:** Azure-based POC | 1 Sprint (5 working days) | 6 Epics | 15 Stories | 25 Story Points  
> **Current Repo State:** Starter skeleton only — [`frontend/`](file:///C:/Users/10880841/OneDrive%20-%20LTM/Desktop/GLADIATOR/IT_HELPDESK/IT-HELPDESK/frontend/src/App.jsx) (React 19 + Vite 8 + Tailwind v4 placeholder) and an empty [`server/main.py`](file:///C:/Users/10880841/OneDrive%20-%20LTM/Desktop/GLADIATOR/IT_HELPDESK/IT-HELPDESK/server/main.py).

---

## 1. Conflicts & Clarifications Found Across the Docs

Before coding, note these mismatches between the PDF and the 5 Excel sheets:

| Topic | What the Docs Say | Recommended Decision |
| :--- | :--- | :--- |
| **UI Framework** | PDF allows React; Tech Stack sheet says Streamlit ("avoid separate frontend engineering"). Your repo already has React + Vite + Tailwind. | **Keep React** (already initialized in `frontend/`), unless your evaluator strictly requires Streamlit. |
| **Cloud Scope** | Scope sheet rows 6 & 8 mention "Azure + GCP", and Tech Stack includes a Cloud Run row — **but** Epics subtitle, Tech Stack subtitle, and Scope row 9 all say **"Azure only. ACA and EDM remain GCP projects."** | **Treat as Azure-only** (with local Docker fallback if Azure resources aren't pre-provisioned). Confirm once with your lead. |
| **MCP Tool Coverage** | Tech Stack lists 3 tools: `search_it_knowledge`, `create_it_ticket`, `get_my_tickets`. User Stories also call for a **document ingestion tool** (`ITH-04`) and an **admin-only ticket status update tool** (`ITH-12`). | Implement **all 5 MCP tools** behind role/boundary checks so every story AC is satisfied. |
| **Story IDs** | Left column in the User Stories screenshot is clipped as `H-01`–`H-15`. | Referenced below as `ITH-01`–`ITH-15` (same 01–15 sequence). |
| **Local vs Azure LLM** | Tech Stack specifies **Azure OpenAI** behind a provider adapter; Scope notes local Docker fallback if no endpoint is provisioned. | Put LLM & Embeddings behind a clean `llm_provider.py` adapter (`azure` or `openai`-compatible env config). |
| **Day 1–5 Order** | PDF is a basic 5-day app build; Excel Sprint Plan adds **MCP (Day 3)** and **Azure deployment/observability (Day 4)**. | Follow the **Excel Sprint Plan** (superset of the PDF) so both deliverables and review evidence are covered. |

---

## 2. Target System Architecture

```mermaid
flowchart LR
    UI["React UI (frontend/)"] -->|"HTTPS + JWT"| API["FastAPI Backend (server/)"]
    MCPClient["Agent / MCP Client"] -->|"MCP Protocol + JWT"| Func["Azure Functions MCP (mcp_functions/)"]
    Func -->|"Imports shared logic"| Svc["Python Service Layer (server/app/services/)"]
    API --> Svc
    Svc --> DB["SQLite (users, docs, chats, tickets, audit)"]
    Svc --> Vec["Chroma Vector Store (persistent chunks)"]
    Svc --> LLM["LLM Provider Adapter (Azure OpenAI)"]
    API --> Obs["Application Insights / Azure Monitor"]
    Func --> Obs
    KV["Azure Key Vault + Managed Identity"] --> API
    KV --> Func
```

---

## 3. Recommended Repository Structure

Keep your existing `frontend/` and expand `server/` into clean modular layers so **FastAPI routes and Azure Functions MCP tools share the exact same business logic**:

```text
IT-HELPDESK/
├── frontend/                         # Existing React 19 + Vite + Tailwind v4 app
│   └── src/
│       ├── api/                      # Axios/fetch wrapper attaching JWT + 401/403 handling
│       ├── context/                  # AuthContext (user, role, token, login/logout)
│       ├── components/               # Navbar, ProtectedRoute, ChatMessage, CitationBadge, TicketForm, StatusBadge
│       └── pages/                    # LoginPage, ChatPage, MyTicketsPage, AdminDocsPage, AdminTicketsPage
├── server/
│   ├── main.py                       # FastAPI app entrypoint, CORS, routers, startup DB/telemetry init
│   ├── requirements.txt              # fastapi, uvicorn, pydantic, sqlalchemy, pyjwt, passlib/bcrypt, pypdf, langchain, chromadb, openai, fastmcp, opencensus/azure-monitor-opentelemetry, pytest
│   ├── Dockerfile                    # Container build for Azure App Service / Container Apps
│   ├── .env.example                  # Env var template (no real secrets!)
│   └── app/
│       ├── config.py                 # Pydantic Settings (env vars + Key Vault compatible)
│       ├── db.py                     # SQLite engine/session & table initialization
│       ├── models.py                 # ORM tables: User, Document, ChatMessage, Ticket, AuditLog
│       ├── schemas.py                # Pydantic request/response contracts & validation rules
│       ├── security.py               # Password hashing, JWT sign/verify, FastAPI role deps + MCP auth helper
│       ├── telemetry.py              # Structured logging & Application Insights integration (no PII/secrets)
│       ├── llm_provider.py           # Adapter for Azure OpenAI / OpenAI-compatible chat + embeddings
│       ├── services/                 # Reusable business logic (shared by FastAPI AND MCP)
│       │   ├── auth_service.py       # Login verification & demo user seeding
│       │   ├── document_service.py   # File validation, scanned-PDF rejection, extraction, chunking, indexing, deletion
│       │   ├── rag_service.py        # Retrieval with scores, grounding prompt, citations, fallback threshold, output checks
│       │   ├── ticket_service.py     # Create, list own/all, filter, allowed status transitions, resolution notes, audit log
│       │   └── chat_service.py       # Persist & fetch per-user chat history
│       └── routers/                  # Thin HTTP layer only
│           ├── auth.py               # POST /auth/login, GET /auth/me
│           ├── documents.py          # POST /documents/upload, GET /documents, DELETE /documents/{doc_id} (Admin)
│           ├── chat.py               # POST /chat/ask, GET /chat/history
│           └── tickets.py            # POST /tickets, GET /tickets, GET /tickets/{id}, PATCH /tickets/{id}/status (Admin)
├── mcp_functions/                    # Azure Functions (Python) MCP extension layer
│   ├── host.json
│   ├── local.settings.json.example
│   ├── requirements.txt
│   └── function_app.py               # Exposes MCP tools wrapping server/app/services/*
├── data/
│   ├── sample_docs/                  # >= 5 approved synthetic IT FAQ PDF/TXT files
│   ├── uploads/                      # Uploaded runtime docs (gitignored)
│   ├── chroma_db/                    # Persistent Chroma index (gitignored)
│   └── helpdesk.db                   # Persistent SQLite DB (gitignored)
├── tests/
│   ├── test_auth_rbac.py             # 401/403 checks, invalid creds, JWT tampering
│   ├── test_documents.py             # Upload validation, scanned PDF rejection, indexing, deletion
│   ├── test_rag_fallback.py          # Citations present, retrieval score threshold, unanswerable fallback
│   ├── test_tickets_isolation.py     # Own-ticket isolation, admin queue denial, status transition rules, audit trail
│   ├── test_mcp_tools.py             # Discovery, schemas, authed/unauthed calls, role denial, invalid input
│   └── test_telemetry_guardrails.py  # Secret redaction, prompt injection/output checks, event logging
├── docs/
│   ├── DEMO_SCRIPT.md                # Step-by-step end-to-end demo script + 5+ test questions
│   └── DEPLOYMENT.md                 # Local Docker + Azure deployment steps
├── docker-compose.yml                # Local dev/fallback stack (API + UI)
└── README.md                         # Setup, env vars, demo credentials, API & MCP summary
```

---

## 4. Part-by-Part Build Breakdown

### Part 0 — Setup, Config & Synthetic Data
**Goal:** Lock down environment, dependencies, and seed data before writing features.

- [ ] Decide **React (keep current)** vs Streamlit, and confirm **Azure-only** scope.
- [ ] Verify pre-provisioned Azure prerequisites: Subscription/RBAC, Azure OpenAI endpoint + deployments (chat + embeddings), App Service or Container Apps, Function App (Python), Key Vault, Application Insights.
- [ ] Create `server/.env.example` with placeholders for: `JWT_SECRET`, `JWT_EXPIRE_MINUTES`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` (or Managed Identity flag), `AZURE_OPENAI_CHAT_DEPLOYMENT`, `AZURE_OPENAI_EMBEDDING_DEPLOYMENT`, `RAG_MIN_RELEVANCE_SCORE`, `SQLITE_PATH`, `CHROMA_DIR`, `MAX_UPLOAD_MB`, `APPLICATIONINSIGHTS_CONNECTION_STRING`.
- [ ] Create **at least 5 synthetic IT FAQ files** in `data/sample_docs/` (mix of `.pdf` and `.txt`):
  1. `vpn_configuration_guide.pdf` (VPN setup & password reset steps)
  2. `password_reset_policy.txt` (account unlock, MFA, password rules)
  3. `software_installation_faq.pdf` (approved apps, request process)
  4. `email_configuration_guide.txt` (Outlook/mobile setup, troubleshooting)
  5. `employee_onboarding_checklist.pdf` (laptop setup, accounts, day-1 IT steps)
- [ ] Prepare **1 scanned/image-only PDF** and **1 unsupported file** (e.g., `.exe`/`.docx`) for negative tests.
- [ ] Write **at least 5 test questions** (4 answerable with expected doc names + 1+ unanswerable, e.g., *"Can IT replace my personal phone?"*).

---

### Part 1 — Database Schema & Persistence
**Covers:** `AZ-ITH-E06` (`ITH-13` — 1 SP, Must)

**What to build:** `server/app/db.py`, `server/app/models.py`, `server/app/config.py`

| Table | Key Columns | Purpose |
| :--- | :--- | :--- |
| `users` | `id`, `email`, `password_hash`, `full_name`, `role` (`employee` \| `admin`), `created_at` | Stores demo accounts seeded on startup |
| `documents` | `id`, `filename`, `content_type`, `file_size`, `file_path`, `chunk_count`, `uploaded_by`, `uploaded_at`, `is_active` | Tracks approved KB docs & metadata |
| `chat_messages` | `id`, `user_id` (FK), `question`, `answer`, `source_documents` (JSON), `retrieval_score`, `is_fallback`, `created_at` | Per-user chat history |
| `tickets` | `id` (e.g., `TKT-0001`), `owner_id` (FK), `subject`, `description`, `category`, `status` (`Open` \| `In Progress` \| `Resolved`), `resolution_notes`, `created_at`, `updated_at` | Employee tickets & admin resolution |
| `audit_logs` | `id`, `actor_id`, `action`, `target_type`, `target_id`, `details`, `created_at` | Records ticket status transitions, doc uploads/deletes |

- Configure Chroma persistent client writing to `data/chroma_db/` with cosine similarity distance so scores are easy to threshold.
- Seed at least **2 employees** (to prove cross-user isolation!) and **1 admin** on startup (idempotent).
- **Done when:** Restarting the server keeps all users, documents, chat messages, tickets, audit logs, and Chroma vectors intact.

---

### Part 2 — Authentication & Role-Based Access Control (RBAC)
**Covers:** `AZ-ITH-E01` (`ITH-01` — 2 SP, `ITH-02` — 2 SP, Must)

**What to build:** `server/app/security.py`, `server/app/services/auth_service.py`, `server/app/routers/auth.py`

- **Password hashing:** Hash seeded passwords (bcrypt / argon2 via `passlib` or `bcrypt`). Never store plaintext passwords in DB.
- **JWT payload:** Include `sub` (user ID), `email`, `role`, `iat`, `exp`. Sign with `JWT_SECRET` (from env / Key Vault).
- **Endpoints:**
  - `POST /auth/login` → validates credentials, returns `{ access_token, token_type, user: { id, email, full_name, role } }`. Invalid credentials return `401` and log login failure (without logging password).
  - `GET /auth/me` → returns authenticated user profile.
- **Reusable auth dependencies (used by BOTH FastAPI & MCP):**
  - `verify_jwt(token)` → raises unauthorized (`401`) if missing/expired/invalid.
  - `require_role(user, allowed_roles)` → raises forbidden (`403`) if role mismatches and logs authorization denial.
  - FastAPI dependencies: `get_current_user`, `require_admin`.
- **Done when:**
  - Unauthenticated calls to any protected route return `401`.
  - Employee hitting admin endpoints (`POST /documents/upload`, `DELETE /documents/{id}`, `PATCH /tickets/{id}/status`, global ticket queue) returns `403`.

---

### Part 3 — Knowledge Document Administration & Dynamic Indexing
**Covers:** `AZ-ITH-E02` (`ITH-03` — 2 SP Must, `ITH-04` — 2 SP Must, `ITH-05` — 1 SP Should)

**What to build:** `server/app/services/document_service.py`, `server/app/routers/documents.py`

- **Validation rules (`ITH-03`):**
  - Allowlist file types: `.pdf`, `.txt` only (check extension + MIME/magic bytes).
  - Enforce max file size (e.g., `MAX_UPLOAD_MB=10`).
  - Sanitize filename to prevent path traversal.
  - **Scanned PDF rejection:** After extracting text with `pypdf`, if trimmed text length is below a threshold (e.g., `< 50` chars), reject cleanly with HTTP `400` and message explaining OCR/scanned PDFs are not supported.
- **Extraction, chunking & indexing (`ITH-04`):**
  - Split text using LangChain `RecursiveCharacterTextSplitter` (e.g., `chunk_size=700`, `chunk_overlap=100`).
  - Attach rich metadata to every chunk: `{ doc_id, filename, chunk_index, uploaded_at }`.
  - Embed via `llm_provider.py` and upsert immediately into Chroma — **searchable with zero restart**.
  - Save document metadata row in SQLite + audit log.
- **Removal (`ITH-05`):**
  - `DELETE /documents/{doc_id}` (Admin only): delete chunks from Chroma where `doc_id == ...`, mark/delete row in SQLite, remove file from `data/uploads/`, write audit log.
- **Endpoints (all Admin-only except optional read summary if needed):**
  - `POST /documents/upload` (multipart file)
  - `GET /documents` (list uploaded docs with status, size, chunk count, date)
  - `DELETE /documents/{doc_id}`
- **Done when:** Upload a PDF/TXT → immediately queryable; upload `.docx` or scanned PDF → cleanly rejected; delete doc → removed source never appears in retrieval again.

---

### Part 4 — RAG Pipeline, Citations, Grounding & Safe Fallback
**Covers:** `AZ-ITH-E03` (`ITH-06` — 2 SP, `ITH-07` — 2 SP, `ITH-08` — 2 SP, all Must)

**What to build:** `server/app/llm_provider.py`, `server/app/services/rag_service.py`, `server/app/routers/chat.py`

- **Retrieval (`ITH-06`):**
  - Query Chroma for top `k=4` chunks with similarity scores (`similarity_search_with_relevance_scores` or normalized cosine distance).
  - Return structured evidence list: `{ doc_id, filename, chunk_index, snippet, score }`.
  - Compute `best_score`; if empty KB **or** `best_score < RAG_MIN_RELEVANCE_SCORE` → mark `has_evidence = False`.
- **Deterministic grounding & guardrails (`ITH-07`):**
  - Enforce strict system prompt: *Answer ONLY from the provided context. Be concise. Cite the exact source filename(s). Do NOT invent steps, links, or policies. If context is insufficient, respond with the fallback statement.*
  - Basic input/output guardrail checks: reject empty/oversized prompts, sanitize/block obvious prompt-injection attempts asking to ignore system instructions, and verify cited filenames in the answer actually exist in the retrieved evidence list (prevent hallucinated citations!).
- **Safe fallback + prefilled ticket trigger (`ITH-08`):**
  - When `has_evidence == False` (or LLM returns explicit insufficient-context marker), return:
    - `is_fallback: true`
    - `answer`: *"I could not find enough approved IT guidance to confirm an answer to your question. Would you like to create a support ticket?"*
    - `sources: []`
    - `suggested_ticket: { subject, description: original_question, category: inferred_or_"General" }`
  - **No automatic ticket creation!** Require explicit employee confirmation in UI/MCP tool call.
- **Endpoints:**
  - `POST /chat/ask` → `{ question }` → returns `{ message_id, answer, sources, retrieval_score, is_fallback, suggested_ticket }` (and persists to `chat_messages` tied to JWT `user.id`).
  - `GET /chat/history` → returns ONLY the logged-in user's chat history ordered chronologically.
- **Done when:** VPN/password questions return concise cited answers with real filenames & scores; *"Can IT replace my personal phone?"* triggers safe fallback with prefilled ticket payload and no fabricated steps.

---

### Part 5 — Ticket Workflows & Employee/Admin Separation
**Covers:** `AZ-ITH-E04` (`ITH-09` — 1 SP, `ITH-10` — 2 SP) & `AZ-ITH-E05` (`ITH-11` — 2 SP, `ITH-12` — 2 SP)

**What to build:** `server/app/services/ticket_service.py`, `server/app/routers/tickets.py`

- **Ticket creation (`ITH-09`):**
  - `POST /tickets` with `{ subject, description, category }` (Pydantic validates non-empty fields, max lengths, allowed categories like `VPN`, `Password/Access`, `Software`, `Email`, `Onboarding`, `Hardware`, `Other`).
  - **Always set `owner_id = current_user.id` from JWT** — never accept `owner_id` from request body!
  - Generate human-friendly ID (`TKT-0001`), set initial status `Open`.
- **Employee view & isolation (`ITH-10`):**
  - `GET /tickets` → if **employee**, strictly return rows where `owner_id == current_user.id`. If **admin**, return all tickets (with optional query filters: `?status=&category=&search=`).
  - `GET /tickets/{ticket_id}` → return `403` (or `404`) if employee requests another user's ticket!
- **Admin queue (`ITH-11`):**
  - Add explicit filter support (`status`, `category`, `owner_email`, `search`) for admin queue. Optionally expose `GET /admin/tickets` (strictly `403` for employees) or enforce role logic cleanly on `GET /tickets` — **recommended:** keep `GET /tickets` for own/all as listed in the PDF **and** add `GET /admin/tickets` if tests assert a dedicated admin queue route returns `403`.
- **Admin status update & transition rules (`ITH-12`):**
  - `PATCH /tickets/{ticket_id}/status` (Admin only — `403` for employee).
  - Enforce deterministic state machine in Python:
    - `Open` → `In Progress` | `Resolved`
    - `In Progress` → `Resolved` | `Open`
    - `Resolved` → `Resolved` (or `In Progress` if reopen allowed; reject invalid status strings with `400`/`422`)
  - Accept optional `resolution_notes`, update `updated_at`, and write an `audit_logs` record capturing `{ actor_id, old_status, new_status, notes, timestamp }`.
- **Done when:** Employee A creates a ticket, Employee B cannot see it, Employee cannot call `PATCH /status`, Admin filters/lists all tickets, updates `Open → In Progress → Resolved` with notes, and audit entry persists.

---

### Part 6 — React Frontend (`frontend/`)
**Covers:** User journey UI for `E01`–`E05`

**What to build inside [`frontend/src/`](file:///C:/Users/10880841/OneDrive%20-%20LTM/Desktop/GLADIATOR/IT_HELPDESK/IT-HELPDESK/frontend/src/App.jsx):**

- Install minimal packages: `react-router-dom` (and `lucide-react` for clean icons if desired).
- **`AuthContext` + `api/client.js`:** Attach `Authorization: Bearer <token>`, handle `401` by clearing session & redirecting to login, surface clean error messages on `403`/`400`.
- **Pages:**
  1. **`LoginPage`:** Email/password form, clear invalid-credential error, optional helper note showing POC roles.
  2. **`ChatPage` (Employee & Admin):**
     - Loads saved chat history (`GET /chat/history`).
     - Chat input → calls `POST /chat/ask`.
     - Renders **citation badges** (source filename + retrieval score tooltip) on grounded answers.
     - On `is_fallback: true`, displays a clear limitation banner + **"Create Ticket" button** that opens a confirmation modal/form **prefilled with `suggested_ticket`**.
  3. **`MyTicketsPage` (Employee):**
     - Create ticket form + list of **only own tickets** showing status badge, timestamps, and admin resolution notes.
  4. **`AdminDocsPage` (Admin only, guarded route):**
     - Drag/pick PDF or TXT upload with clear client & server validation feedback (shows scanned-PDF/type errors).
     - Table of indexed docs (filename, chunk count, upload date) with Delete button & confirmation.
  5. **`AdminTicketsPage` (Admin only, guarded route):**
     - Global ticket queue with status/category filters.
     - Row action / drawer to change status (`Open` / `In Progress` / `Resolved`) and save resolution notes.
- **Role-based navigation:** Hide admin tabs for employees (note: backend still enforces `403` regardless of UI).

---

### Part 7 — MCP Tool Contracts & Azure Functions MCP Server
**Covers:** Sprint Plan Day 3 + `ITH-01`, `ITH-02`, `ITH-04`, `ITH-06`, `ITH-08`, `ITH-12`, `ITH-14`

**What to build:** `mcp_functions/function_app.py` (calling `server/app/services/*` directly — no duplicated business logic!)

Define strict Pydantic schemas, auth validation, and an explicit **tool allowlist**:

| MCP Tool Name | Allowed Roles | Parameters | Guardrails / Rules |
| :--- | :--- | :--- | :--- |
| `search_it_knowledge` | `employee`, `admin` | `query: str`, `auth_token: str` | Validates JWT; returns top chunks, source metadata, retrieval score & `has_evidence` flag |
| `create_it_ticket` | `employee`, `admin` | `subject: str`, `description: str`, `category: str`, `user_confirmed: bool`, `auth_token: str` | Validates JWT; **rejects unless `user_confirmed == True`**; derives `owner_id` from JWT only |
| `get_my_tickets` | `employee`, `admin` | `auth_token: str` | Validates JWT; strictly filters by JWT `user.id` (never trusts a spoofed `user_id` parameter!) |
| `ingest_knowledge_document` | `admin` only | `filename: str`, `content_base64: str`, `content_type: str`, `auth_token: str` | Validates JWT + `admin` role (`403` otherwise); validates file type/size/text extraction; retains source metadata |
| `update_ticket_status` | `admin` only | `ticket_id: str`, `new_status: str`, `resolution_notes: str`, `auth_token: str` | Validates JWT + `admin` role (`403` otherwise); enforces allowed status transitions + writes audit actor/time |

> **Important Security Check:** Even though the Tech Stack sheet wrote `get_my_tickets(user_id)`, **never trust a caller-supplied `user_id` for authorization**. Either omit it or verify `user_id == jwt.sub` and reject any mismatch.

- Test MCP tool **discovery** (`list_tools`) and **invocation** (authenticated, unauthenticated, employee calling admin tool, invalid input, missing confirmation).

---

### Part 8 — Observability, Security Hardening & Azure Deployment
**Covers:** Sprint Plan Day 4 + Tech Stack Monitoring/Security/Deploy rows

1. **Telemetry (`server/app/telemetry.py`):**
   - Emit structured events to Azure Monitor / Application Insights for:
     - `auth_login_success` / `auth_login_failure`
     - `authz_denied` (403 on API or MCP)
     - `document_ingested` / `document_rejected` / `document_deleted`
     - `rag_query` (retrieval score, chunk count, `is_fallback` flag — **do not log raw secrets or sensitive ticket bodies**)
     - `mcp_tool_call` (tool name, role, success/failure, duration)
     - `ticket_created` / `ticket_status_updated` (actor, old→new status)
     - Unhandled exceptions
2. **Dockerization:**
   - Build clean `Dockerfile` for `server/` (and optional `docker-compose.yml` for local fallback).
   - Push container image to **Azure Container Registry (ACR)** via simple Git CI workflow.
3. **Azure Deployment (keep minimal — no AKS/microservices):**
   - Host FastAPI app on **Azure App Service** or **Azure Container Apps** (plus static React build hosted via App Service / Static Web Apps / same container).
   - Deploy `mcp_functions/` to **Azure Functions (Python)** with MCP extension.
   - Configure **Managed Identity** to pull secrets (`JWT_SECRET`, `AZURE_OPENAI_API_KEY` if not using AAD token) from **Azure Key Vault**.
   - Connect both services to **Application Insights**.
   - Ensure persistent storage mount / backup strategy for SQLite & Chroma (or note POC container persistence limit; Azure Blob optional for raw uploads).

---

### Part 9 — Testing, Evaluation & Demo Prep
**Covers:** `AZ-ITH-E06` (`ITH-14` — 1 SP, `ITH-15` — 1 SP, Must) + Sprint Plan Day 5

- **Automated test suite (`pytest`):**
  - `test_auth_rbac.py`: valid login, invalid login, missing JWT (`401`), expired/tampered JWT (`401`), employee→admin API (`403`).
  - `test_documents.py`: valid PDF/TXT upload, unsupported ext rejected, oversized file rejected, scanned PDF rejected, chunk metadata saved, delete removes from retrieval.
  - `test_rag_fallback.py`: answerable query returns citation matching retrieved doc; unanswerable query returns `is_fallback=True` & prefilled ticket without invented steps.
  - `test_tickets_isolation.py`: owner taken from JWT; Employee A cannot read Employee B's ticket; employee cannot access global admin queue or `PATCH /status`; invalid transition rejected; audit log created.
  - `test_mcp_tools.py`: tool discovery lists allowlisted tools; authenticated call succeeds; unauthenticated fails; employee calling `ingest_knowledge_document` or `update_ticket_status` denied; `create_it_ticket` without `user_confirmed=True` rejected.
  - `test_telemetry_guardrails.py`: telemetry helper logs events without passwords/tokens/sensitive text; prompt-injection check triggers safe handling.
- **Documentation & Demo (`docs/DEMO_SCRIPT.md`, `README.md`):**
  - Clear setup steps (local + Docker + Azure env vars).
  - Demo script walking end-to-end:
    1. Admin logs in → uploads 5 approved FAQ docs → shows indexed list.
    2. Employee logs in → asks answerable VPN/password question → shows cited answer + doc name + score.
    3. Employee asks unanswerable question (*"Can IT replace my personal phone?"*) → shows safe fallback + clicks **Create Ticket** (prefilled question) → confirms & submits.
    4. Employee checks **My Tickets** (sees own ticket only; show denied attempt to access another user's ticket / admin route).
    5. Admin views global queue → updates ticket `Open → In Progress → Resolved` with resolution note.
    6. Employee sees updated `Resolved` status & note.
    7. Show **MCP tool discovery + authed/denied tool call** + **Application Insights traces** for success & failed calls.

---

## 5. 5-Day Execution Schedule (Sprint 1)

| Day | Focus | Parts Completed | End-of-Day Check |
| :--- | :--- | :--- | :--- |
| **Day 1** | Repo, synthetic docs, DB/Chroma, Auth/RBAC, FastAPI & React skeleton | Parts 0, 1, 2 + base Part 6 (`LoginPage`) | Login works for employee/admin; 401/403 enforced; DB persists across restart |
| **Day 2** | Document ingestion, RAG + citations + fallback, ticket rules & UI wiring | Parts 3, 4, 5 + rest of Part 6 | Full local user journey works (upload → cited Q&A → fallback → ticket → resolve) |
| **Day 3** | MCP tool contracts & Azure Functions MCP server wrapping shared services | Part 7 | MCP tool discovery & local invocation pass for allowed and denied calls |
| **Day 4** | Azure deployment, Managed Identity, Key Vault, guardrails & App Insights | Part 8 | App + MCP Function live on Azure (or local Docker fallback) with traces in App Insights |
| **Day 5** | Full `pytest` suite, security checks, bug fixes, README & demo rehearsal | Part 9 | All tests green; complete demo + evidence verified |

---

## 6. Full Story Traceability Matrix (25 Story Points)

| Story | Epic | Title | Priority | SP | Mapped Part |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `ITH-01` | E01 | Implement employee/admin login | Must | 2 | Part 2 |
| `ITH-02` | E01 | Enforce role-based API access (API + MCP) | Must | 2 | Part 2 & Part 7 |
| `ITH-03` | E02 | Upload approved IT documents | Must | 2 | Part 3 |
| `ITH-04` | E02 | Extract, chunk and index documents | Must | 2 | Part 3 & Part 7 |
| `ITH-05` | E02 | Remove a knowledge document | Should | 1 | Part 3 |
| `ITH-06` | E03 | Retrieve relevant IT passages | Must | 2 | Part 4 & Part 7 |
| `ITH-07` | E03 | Generate cited helpdesk answers | Must | 2 | Part 4 |
| `ITH-08` | E03 | Provide fallback and ticket action | Must | 2 | Part 4, Part 6 & Part 7 |
| `ITH-09` | E04 | Create an IT support ticket | Must | 1 | Part 5 & Part 7 |
| `ITH-10` | E04 | Show employee-owned tickets and history | Must | 2 | Part 5, Part 6 & Part 7 |
| `ITH-11` | E05 | Provide admin ticket queue | Must | 2 | Part 5 & Part 6 |
| `ITH-12` | E05 | Update ticket status and notes | Must | 2 | Part 5 & Part 7 |
| `ITH-13` | E06 | Persist user, doc, chat & ticket records | Must | 1 | Part 1 |
| `ITH-14` | E06 | Test access control, RAG, MCP & telemetry | Must | 1 | Part 9 |
| `ITH-15` | E06 | Demonstrate end-to-end ticket resolution | Must | 1 | Part 9 |
| | | **Total** | | **25** | |

---

## 7. Explicitly Out of Scope (Do Not Build)

Keep the 5-day POC lean — avoid adding:
- Entra ID / SSO
- Production ITSM integration (ServiceNow, Jira, etc.)
- Email notifications
- Enterprise SLA workflows
- OCR for scanned PDFs
- Multi-agent automation or autonomous IT remediation
- Data warehouses, AKS, Kubernetes, or microservices
