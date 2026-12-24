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