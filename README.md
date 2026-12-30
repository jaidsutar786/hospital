# MediRecord

MediRecord is a multi-hospital patient-record application. Development follows
the phase checklist in [PROJECT_MASTER_PLAN.txt](./PROJECT_MASTER_PLAN.txt).
The frontend reuses the existing theme, Navbar, Sidebar, and MainLayout.

## PostgreSQL setup

1. Start the local PostgreSQL service.
2. Create the required database if it does not already exist:

   ```powershell
   psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE medirecord_db;"
   ```

   PostgreSQL will prompt for the `postgres` user's password. Skip this step if
   `medirecord_db` already exists.
3. Copy the environment template and edit the local-only file:

   ```powershell
   if (!(Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
   ```

   Set `DJANGO_SECRET_KEY` to a long random value and `DB_PASSWORD` to the
   PostgreSQL password in `backend\.env`. Do not commit this file or paste
   secrets into chat. You can generate a secret with:

   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(50))"
   ```

## Development setup (Windows PowerShell)

Start the Django API in one terminal:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
python backend\manage.py check
python backend\manage.py migrate
python backend\manage.py createsuperuser
python backend\manage.py test core
python backend\manage.py runserver
```

The Django superuser is the platform administrator. Create one locally with
`createsuperuser`; do not add administrator credentials to source code. Sign in
through `/login` to reach the platform dashboard. Platform screens manage
hospital registration and account/membership metadata only, not patient
clinical records.

Start the frontend in a second terminal:

```powershell
npm install
npm run dev
```

The Vite development server proxies `/api` requests to Django at port 8000.
The API health endpoint is `http://127.0.0.1:8000/api/health/`.

Offline synchronization and private data operations are documented in
[OFFLINE_SYNC.md](./OFFLINE_SYNC.md),
[backend/BACKUP_RECOVERY.md](./backend/BACKUP_RECOVERY.md) and
[backend/SECURE_DOCUMENT_STORAGE.md](./backend/SECURE_DOCUMENT_STORAGE.md).
The backend directory is maintained as a nested Git repository; backend
changes must be pushed from that repository separately from the frontend.

## Hospital staff access

After a platform administrator approves a hospital, its registering owner keeps
the same account and receives an active Hospital Admin membership. Hospital
Admins can open **Doctors & receptionists** to invite and manage staff for their
selected hospital. Platform administrators approve hospitals and manage
platform-wide account profiles; they do not assign hospital staff roles. New
staff accounts remain inactive until the staff member opens the emailed,
one-time activation link and sets their own password; the link expires after
72 hours. Existing accounts can accept a hospital membership without creating
another login.

When an account has active memberships in multiple hospitals, MediRecord asks
the user to select a workspace. The selected hospital ID is sent with
hospital-scoped API requests, and the backend validates membership and role on
every request; browser storage is not treated as authorization.

Production invitations and password-reset emails use Resend's HTTPS API. Set
`RESEND_API_KEY` and `DJANGO_DEFAULT_FROM_EMAIL` in the backend host's secret
environment configuration. Verify a domain you control with Resend and use a
sender on that domain; do not put API keys in the frontend or source control.
See `EMAIL_DELIVERY.md` in the separately maintained backend repository.

During local development (`DJANGO_DEBUG=True`), email is written to the
`manage.py runserver` terminal instead of being sent. Treat those local
activation links as secrets and use test accounts only.

Staff invitation endpoints are hospital-admin-only, and invitation tokens are
stored as hashes rather than plaintext. Resending a pending invite generates a
new one-time link and invalidates the previous link.

## Existing database migration note

The database already contains Django's built-in auth/admin migrations. To
preserve it, MediRecord adds an `AccountProfile` related to Django's existing
User and does not switch `AUTH_USER_MODEL`. Replacing the built-in User now
would require a carefully planned database rebuild or migration and is not
silently attempted.
