# Every.org donation processor (take-home)

A small internal tool: an HTTP API to ingest and manage donations, plus a browser dashboard for operators. The spec is in [`docs/SWE-Take-home.pdf`](docs/SWE-Take-home.pdf).

## Run locally

```bash
npm install
cd server && npm install
cd ../client && npm install
cd ..
npm run dev
```

- **API:** [http://127.0.0.1:3000](http://127.0.0.1:3000) (see `GET /health`, `GET /donations`, etc.)
- **UI:** [http://127.0.0.1:5173](http://127.0.0.1:5173) — the Vite dev server proxies `/api/*` to the API, so the dashboard calls `/api/...` without CORS issues.

Production-style deploy can set `VITE_API_BASE` in the client to the public API origin (and enable CORS for that host on the server).

## API behavior (idempotency and conflicts)

- **POST `/donations`**
  - **201** with the donation: created, or a safe replay of the same request.
  - **409** if a donation with the same `uuid` already exists and the body does **not** match the stored record (a real conflict, e.g. two different payloads for the same id).
  - Replaying the same payload for the same `uuid` is treated as idempotent: the server returns **201** with the existing row (no second row). The client does not get an error, which matches typical “at least once” delivery of ingests.

- **PATCH `/donations/:uuid/status`**
  - **409** (required by the spec) if the request asks for a status that is already the current one — we treat that as a duplicate / conflicting “no-op” update and do not change `updatedAt`.
  - **422** for any transition that is not: `new → pending`, `pending → success`, or `pending → failure`.

Other duplicate semantics for PATCH (e.g. `If-Match` / idempotency keys) are out of scope; the implementation follows the spec’s minimum of rejecting same-status updates with 409.

## Product / UI notes

- **Valid transitions only:** Only the next valid actions are shown; terminal rows (`success` / `failure`) have no actions.
- **API errors** are shown per row (after a status click) and at the top for list load failures.
- **Amounts** are shown in US dollars, not cents.
- **Optional extensions:** filter by status and payment method, plus a small summary (counts and a terminal success rate over completed success+failure items). Summary and filters apply to the same loaded dataset (filtered list), so operators can focus on a slice and see numbers for that slice.

## Project layout

- `server/` — Node + Express + TypeScript, in-memory store seeded from `src/seed.json`.
- `client/` — React + Vite + TypeScript dashboard.
- `docs/SWE-Take-home.pdf` — original assignment PDF.

## Tests

This submission focuses on a clear, runnable app. Run the stack with `npm run dev` and exercise the UI and `curl` against the API as needed.

## Git on Windows (repo on `D:`)

If `git init` or `git config` reports **“could not write config file .git/config: Permission denied”** for this path but the same commands work under `C:\` (e.g. `%TEMP%`), something on the machine is blocking **Git for Windows** from creating or updating `.git\config` on that drive (third-party antivirus, device filter, or policy). This repo was bootstrapped with a valid `.git/config` so normal work (`git add`, `git commit`, `git push` with inline `-c user.name` / `-c user.email` if needed) can proceed; use `git config --global` (stored under your user profile on `C:`) for user identity. Long-term fixes: move the clone to `C:\`, add an exclusion for `C:\Program Files\Git\cmd\git.exe` or the project folder in your security software, or resolve the drive-specific policy with your administrator.
