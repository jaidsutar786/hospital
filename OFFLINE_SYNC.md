# MediRecord offline use

## Before going offline

Open MediRecord while connected and sign in to the correct hospital. The
service worker caches the application shell and static assets, not API
responses. Patient and visit records are cached only when the signed-in user
loads them through the existing hospital/role-authorized APIs.

On supported browsers, install MediRecord from Chrome's install control. PWA
installation requires HTTPS in production; `localhost` is treated as secure for
local development.

## While offline

After a temporary network loss, the cached app interface can reopen in Chrome.
The connection bar shows the offline state. Previously synchronized,
hospital-scoped records remain available to that user on that device. Patient,
visit, and supported prescription changes that pass the existing offline role
checks are encrypted in IndexedDB and added to the pending queue.

An offline record is not available on another phone/computer until it has
synchronized. Never use offline access as a way to bypass role permissions or
view unsynchronized records.

## When connection returns

MediRecord checks the selected hospital membership, then sends queued
operations to `POST /api/offline/sync/`. Each operation has a unique
idempotency key so retries do not duplicate records. The status bar shows
pending work and provides **Sync Now**. Failed items can be retried. If a
record changed on the server after the device's cached version, the server
returns a conflict and MediRecord preserves the local edit for review rather
than silently overwriting clinical information.

Sign out clears protected offline records and queued work from this browser.
Remote membership revocation cannot be detected while a device is offline;
access is revalidated on reconnect. Local encryption does not protect against
same-origin script compromise or a compromised/unlocked browser profile.

## Current validation boundary

Automated tests cover backend idempotency, permissions, and stale-version
conflicts. Production-browser smoke tests cover reopening the cached app shell
while offline, redirecting an unauthenticated offline dashboard visit to login,
and a mocked offline patient registration/reconnect sync. Logout was also
browser-checked to clear protected IndexedDB stores. Backend backup/restore
round-trip and full test details are in `backend/BACKUP_RECOVERY.md` and
`PROJECT_MASTER_PLAN.txt`.

Live-backend browser checks for offline updates/visits/prescriptions,
retry/conflict UX, role/tenant isolation, and install/standalone mode on
supported devices are still required before Phase 12 can be marked complete.
