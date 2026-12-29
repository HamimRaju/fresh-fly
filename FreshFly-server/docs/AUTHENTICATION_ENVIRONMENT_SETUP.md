# Authentication Environment Setup (Step 03 — unblock checklist)

**Current state (2026-12-22): ✅ WORKING — Phase 0 gate PASSED live against Atlas.** `FreshFly-server/.env` exists with all required variables configured (verified by presence booleans only; values never printed). Live Mongoose connectivity, connection reuse, replica-set transactions (rollback + commit), Better Auth persistence (temporary records, cleaned to zero), and RW permissions were all executed successfully — see `STEP_03_AUTH_IMPLEMENTATION_REPORT.md`. Google OAuth: code configured 2026-12-22 (conditional provider in `src/integrations/better-auth/auth.ts`, paired env validation) and credentials present in the local `.env` (presence only — values never printed); a live Google sign-in has **not** been verified yet, and Google Cloud console / deployment steps remain (§2). Mail provider variables are still unset. **Never paste real production secrets into chat or commit them** — put them only in the local `.env` (git-ignored) or the host's secret store.

> **⚠️ Credential-rotation required:** a security audit (2026-12-23, see `docs/SECURITY_REMEDIATION.md`) found a real `BETTER_AUTH_SECRET` committed in `.env.example` history (all 3 commits); the MongoDB/Google values seen in the former *uncommitted* working-tree copy of `.env.example` were never committed but must still be treated as exposed. `.env.example` now contains placeholders only. **Rotate** the Atlas DB password, `BETTER_AUTH_SECRET` (local + production, and revoke DB sessions), and the Google OAuth client secret, then update the local `.env` / host secret store. Do not reuse the old values. History rewrite/force-push is planned (`SECURITY_REMEDIATION.md` §4) but **not executed** — awaiting operator approval.

> **Local DNS caveat:** this machine's system DNS (router `192.168.0.1`) currently refuses queries, so the verification spike used public resolvers inside its own process (application code untouched). On this network the app will fail to resolve Atlas hostnames until the resolver is fixed (router DNS settings or OS DNS changed to e.g. 8.8.8.8/1.1.1.1). On Vercel/CI/correctly-configured networks no workaround is needed. Do not hardcode resolvers into application code.

**Local development overrides (2026-12-29):** the ignored client `.env.local` targets `http://localhost:4000`. The ignored server `.env.local` sets development mode and localhost origins, uses the isolated `freshfly_dev` database, and disables SSLCommerz; its `MONGODB_URI` and Better Auth/Google credentials are inherited from the server `.env`. Restart both dev servers after changing these files. This keeps local test accounts out of the `freshfly` production database.

## 1. Required to start (Phase 0 gate)

Copy `.env.example` → `.env` and fill:

| Variable | Value guidance |
|---|---|
| `MONGODB_URI` | Dev/sandbox Atlas URI **or** local replica-set URI. Dev-only user with readWrite on the dev DB. Never production. |
| `MONGODB_DB_NAME` | e.g. `freshfly_dev` |
| `BETTER_AUTH_SECRET` | Random ≥ 32 chars (server-side only) |
| `BETTER_AUTH_URL` | e.g. `http://localhost:4000` |
| `CLIENT_URL` | e.g. `http://localhost:3000` (must match the client's origin exactly) |
| `NODE_ENV` | `development` for local work |

Verify before handing back: `npm run typecheck` passes and `GET /health/database` returns 200 (start the server with `npm run dev` after setting `.env`).

## 2. Required for full Step 03 completion

| Variable / item | Needed for | Notes |
|---|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth | **Code-ready (2026-12-22):** set **both or neither** (blank = unset; a half-pair fails startup). Provider is registered only when both are present. `BETTER_AUTH_URL` must be the **backend** origin (local `.env` corrected to the backend origin; `CLIENT_URL` remains the frontend origin). **Deployment/consent-screen checklist:** (1) Google Cloud console → OAuth client → Authorized redirect URIs: register `<BETTER_AUTH_URL>/api/auth/callback/google` for production **and** `http://localhost:4000/api/auth/callback/google` for local dev; (2) Authorized JavaScript origins: backend origin (and frontend origin if a JS-origin flow is ever added); (3) OAuth consent screen: app name/logo/support email, required scopes restricted to `openid email profile` (Better Auth defaults), branding/domain verification where applicable; while the app is in *Testing* status add every signing-in account as a test user (max 100) or **Publish** the app (verification may be required before unrestricted use); (4) set both vars in the backend host's secret store for production — never in the client env; (5) rotate the previously committed Google secret (see warning above) and update the client secret in `.env`/host store; (6) perform an actual Google sign-in test in a browser (locally and against production) before claiming OAuth works — **not yet done**. |
| `MAIL_PROVIDER`, `MAIL_API_KEY` (+ sending domain verified) | Password-reset & verification mail (Phase 2) | Provider choice still open (Step 01 D3). Without mail, reset *requests* can be coded but not delivered end-to-end. |
| `SERVER_URL` | Mail links / future callbacks | Public base URL of this server. |
| Admin bootstrap | **Implemented (Phase 1)** | Operator-run only: `ADMIN_BOOTSTRAP_EMAIL=… ADMIN_BOOTSTRAP_PASSWORD=…(≥12 chars) npm run bootstrap:admin`. Refuses if any admin exists. Unset both vars afterwards; never commit them, never set them in deployed runtime env. |

## 2b. Phase 1 behavior notes (2026-12-22)

- Session cookie is `Secure` only when `NODE_ENV=production` **or** `BETTER_AUTH_URL` is https — local http dev (`http://localhost:4000` → `http://localhost:3000`) works without Secure; production must use https URLs.
- Tests: `npm test` runs unit + health + live auth integration tests. The auth integration tests need a reachable MongoDB at `MONGODB_URI` (they fail loudly if unreachable — no silent skip) and clean up their own unique-email users. `tests/setup.ts` defaults to local `127.0.0.1` when env vars are unset; export the `.env` values (and `NODE_ENV=test`) to run against Atlas.
- Local DNS on this machine is broken (§ caveat above): Phase 1 live verification used a **test-process-only** resolver override (same approach as the Phase 0 spike); application code contains no DNS workaround and must not gain one.

## 3. Local MongoDB alternative (no Atlas)

1. Install MongoDB 7+ mongod.
2. Run a single-node replica set (required to verify transactions):
   `mongod --replset rs0 --dbpath <dir>` then `rs.initiate()` in mongosh.
3. `.env`: `MONGODB_URI=mongodb://127.0.0.1:27017/freshfly_dev?directConnection=true` (add `&replicaSet=rs0` as appropriate).

## 4. Network note

The npm registry was unreachable during Step 02/03 sessions (DNS resolution failure). If that persists, `mongodb-memory-server` cannot be fetched for test automation; a local mongod (option 3) or reachable Atlas (option 1) removes that dependency for the gate.
