# Client Management System

A Laravel-based client management system that imports client data from CSV files,
automatically detects and flags duplicate records, lets you review and manage them
(including duplicate groups), and exports data back to CSV.

The backend exposes a RESTful JSON API; the frontend is an Inertia + React SPA that
consumes that API using the logged-in session (Sanctum stateful authentication).

---

## Features

- **CSV import** — upload `company_name, email, phone_number`; rows are validated,
  invalid rows are reported (without aborting the import), and valid rows are inserted
  in batches. Imports run on a queue and the UI polls for progress.
- **Duplicate detection** — a record is a duplicate when another record shares the same
  `company_name`, `email`, and `phone_number`. Matches are grouped by a normalized hash
  and flagged automatically after each import (and re-evaluated after deletions).
- **Duplicate groups** — see exactly which records are linked: each group has a stable
  color + short hash, the list can be sorted to cluster groups, and a dialog lets you
  resolve a group by deleting members.
- **Management** — filter (all / duplicates / unique), full-text search, column sorting,
  pagination, single delete, and bulk select + delete.
- **CSV export** — stream all / duplicates-only / unique-only back to CSV (memory-safe
  for large datasets via a lazy cursor).
- **Import history** — every import is recorded; open any past import to see its stored
  row-level validation errors.

---

## Tech stack

| Layer    | Tech |
|----------|------|
| Backend  | Laravel 13, PHP 8.5 |
| Frontend | Inertia.js v3 + React 19, Tailwind CSS v4 |
| Auth     | Laravel Fortify (web session) + Sanctum (stateful API) |
| Routing  | Laravel Wayfinder (typed route helpers for the frontend) |
| Testing  | Pest 4 |
| Database | SQLite (default; any Laravel-supported driver works) |

---

## Prerequisites

- PHP **8.5+** with the usual Laravel extensions
- Composer
- Node.js **18+** and npm
- SQLite (default) — or MySQL/PostgreSQL if you prefer
- Optional: [Laravel Herd](https://herd.laravel.com/) (the app is served at `http://cms.test`)

---

## Installation

```bash
# 1. Install dependencies
composer install
npm install

# 2. Environment
cp .env.example .env
php artisan key:generate

# 3. Database (SQLite by default)
touch database/database.sqlite
php artisan migrate

# 4. (Optional) build the frontend
npm run build
```

### Configuration notes

- **Database** — defaults to SQLite at `database/database.sqlite`. To use MySQL/Postgres,
  set `DB_CONNECTION` and related vars in `.env`, then `php artisan migrate`.
- **Queue** — imports are dispatched to a queue. `QUEUE_CONNECTION=database` (default)
  requires a running worker (see below). Set `QUEUE_CONNECTION=sync` to process imports
  inline during the request instead.
- **APP_URL** — used by Sanctum's stateful-domain list so the first-party SPA can
  authenticate against `/api` with the session cookie. Defaults to `http://cms.test`.

---

## Running the app

With **Laravel Herd** the site is always served at `http://cms.test`. Otherwise:

```bash
php artisan serve            # serve the app
npm run dev                  # Vite dev server (HMR)
php artisan queue:work       # process queued imports (required for QUEUE_CONNECTION=database)
```

Or run everything together (if your project defines it):

```bash
composer run dev
```

**Large imports.** `ProcessCsvJob` sets a 10-minute (`600s`) timeout, but the worker's
own timeout must allow it too. For big files run the worker with a matching timeout:

```bash
php artisan queue:work --timeout=600 --tries=1
```

For files approaching the 20 MB upload cap, also set PHP `post_max_size` slightly above
`upload_max_filesize` (e.g. `22M`) to leave room for multipart overhead.

Register a user at `/register`, then use the workspace (the **Clients** table and the
**Imports** tab). Use [`sample-clients.csv`](./sample-clients.csv) to try the import
(it intentionally contains a duplicate pair and two invalid rows).

---

## Running tests

Tests use an in-memory SQLite database and the `sync` queue, so no worker is needed.

```bash
php artisan test                      # full suite
php artisan test --compact            # condensed output
php artisan test --filter=CsvImport   # a single file / test
```

Coverage includes CSV import & validation, duplicate detection, export filtering,
sorting, bulk delete, duplicate groups, import history, and auth guards.

---

## API documentation

All `/api` routes require authentication (`auth:sanctum`). First-party (same-domain)
requests authenticate via the **session cookie**; mutating requests must send the
`X-XSRF-TOKEN` header (mirrored from the `XSRF-TOKEN` cookie). External clients may use
Sanctum API tokens.

### Clients

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`    | `/api/clients` | Paginated listing. Query: `filter` (`all`\|`duplicates`\|`unique`), `search`, `sort` (`company_name`\|`email`\|`phone_number`\|`is_duplicate`\|`group`\|`id`), `direction` (`asc`\|`desc`), `per_page` (default 10, max 100), `page`. Each row includes an opaque `group` token (the raw hash is never exposed). |
| `GET`    | `/api/clients/stats` | Counts: `{ total, duplicates, unique, groups }`. |
| `GET`    | `/api/clients/export` | Streamed CSV download of the current view. Query: `filter`, `search`. |
| `GET`    | `/api/clients/{client}/group` | All clients in the same duplicate group as the given client. |
| `PUT`    | `/api/clients/{client}` | Update a client; duplicate flags are recalculated. |
| `DELETE` | `/api/clients/{client}` | Delete one client; duplicate flags are recalculated. |
| `DELETE` | `/api/clients/bulk` | Delete many. Body: `{ "ids": [1,2,3] }`. Returns `{ deleted }`. |
| `DELETE` | `/api/clients/duplicates` | Resolve all duplicate groups: keep the earliest record in each, delete the rest. Returns `{ deleted }`. |

### Imports

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/imports` | Paginated import history (most recent first). |
| `POST` | `/api/clients/import` | Upload a CSV. `multipart/form-data` field `file` (csv/txt, ≤20 MB). Returns `202` with `{ import_id, status }`. |
| `GET`  | `/api/imports/{import}/status` | Import progress + results: `{ status, total_rows, imported, failed, errors[], created_at, updated_at }`. `errors` is **grouped by message** — `[{ message, count, rows[] }]` — so a repeated error stores its text once with the affected row numbers (`rows` is capped at 1000; `count` is the true total). |

### Example

```bash
# List duplicates, sorted by company name
curl -H "Accept: application/json" \
  "http://cms.test/api/clients?filter=duplicates&sort=company_name&direction=asc"

# Export the current view (unique records matching a search)
curl -OJ "http://cms.test/api/clients/export?filter=unique&search=acme"
```

---

## CSV format

```csv
company_name,email,phone_number
Acme Corp,hello@acme.test,+1 (555) 111-2222
Globex,contact@globex.test,5559998888
```

Validation per row:

- `company_name` — required, string, ≤255
- `email` — required, valid email, ≤255
- `phone_number` — required, ≤20, digits and `+ - ( ) space` only

The header row must contain all three columns or the import fails fast. Invalid rows are
skipped and reported in the import's `errors`; valid rows are still imported.

---

## Architecture & decisions

- **Single source of truth via the API.** The Inertia pages are thin shells; all client
  data and mutations flow through `/api/clients...`. Shared logic lives in services
  (`ClientImportService`, `ClientExportService`, `DuplicateDetectionService`) and Eloquent
  scopes (`filter`, `search`) / `Client::stats()`, so the API controllers stay slim and
  there's no web/API duplication. Trade-off: data loads after the page renders, so the UI
  uses loading skeletons.
- **Duplicate detection** uses an indexed `duplicate_hash` = `sha256(lower(company) | lower(email) | phone)`.
  Flagging is done in two portable SQL statements (works identically on SQLite and MySQL)
  rather than a database-specific correlated `UPDATE`.
- **The raw hash is never exposed.** It's a fingerprint of the client's PII (a recipient could
  brute-force it), so it's hidden from API output. The UI instead receives an opaque `group`
  token (a keyed HMAC of the hash) for coloring/identifying groups, and fetches group members
  by client id — the hash stays server-side.
- **Large files** are handled by streaming: imports read the CSV row-by-row with
  `SplFileObject` and insert in 500-row batches; exports stream rows with a lazy cursor.
  Both keep memory flat regardless of dataset size.
- **Background processing.** Imports are queued so large uploads don't block the request;
  the client polls the status endpoint until the import completes.
- **Stateful API auth.** Sanctum's stateful mode lets the first-party SPA authenticate
  with the existing session cookie (no token management), while the same endpoints remain
  available to token-based external clients.

---

## Project structure (key files)

```
app/
  Http/Controllers/
    DashboardController.php          # dashboard (stats + recent imports)
    Api/ClientController.php         # list, stats, export, group, destroy, bulkDestroy
    Api/ImportController.php         # index, store, status
  Jobs/ProcessCsvJob.php             # streamed, batched CSV processing
  Models/{Client,Import}.php
  Services/
    ClientImportService.php
    ClientExportService.php
    ClientRowValidator.php
    DuplicateDetectionService.php
resources/js/
  pages/{dashboard,clients/index,imports/index}.tsx
  components/clients/*               # table, toolbar, stats, dialogs, etc.
  hooks/use-clients.ts
  lib/api.ts                         # fetch wrapper (session + CSRF)
routes/{web,api}.php
```
