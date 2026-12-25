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
