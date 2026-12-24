# Fresh Fly — Post-Database Step 04C Report
## Backend Vercel Deployment Readiness

- **Date:** 2026-12-24
- **Scope:** Read-only inspection of Vercel linkage/authentication, the `fresh-fly-server` project settings and Production environment variable names, redacted origin/target checks, and the Step 04B local process-lifecycle issue.
- **Overall status: `NOT READY — DO NOT DEPLOY`.**
- **Safety:** No deployment, Vercel setting/environment update, `.env` edit, production database connection, seed operation, or full test suite was performed. Environment values and project IDs are not included.

---

## 1. Vercel linkage and CLI access

| Check | Result |
|---|---|
| Vercel CLI | Present, version `66.6.0` |
| CLI authentication | Authenticated; account identity not disclosed |
| Vercel projects visible to CLI | `fresh-fly-server` and `fresh-fly-client` |
| Backend project inspect | Successful by explicit project name |
| `FreshFly-server/.vercel/project.json` | Absent |
| Repository-root `.vercel/project.json` | Present, but its local project metadata does not match either inspected Fresh Fly project |

The backend project is accessible to the authenticated CLI but is not locally linked from `FreshFly-server/`. Inspection used the explicit `fresh-fly-server` project name; no `vercel link` or other local/project mutation was performed.

## 2. Backend Vercel project settings

The authenticated, read-only project inspection returned:

| Setting | Current setting | Assessment |
|---|---|---|
| Project | `fresh-fly-server` | Correct separate backend project exists |
| Root Directory | `FreshFly-server` | **Pass** |
| Framework | `express` | **Pass** |
| Build Command override | Unset | Appropriate for Vercel's Express auto-detection |
| Output Directory override | Unset | Appropriate; this is a Function, not a static output |
| Install Command override | Unset | Vercel auto-detection; server lockfile is under the configured root |
| Node.js version | `26.x` | **Mismatch with Step 04B recommendation and local Node 24 runtime**; set project to `24.x` or explicitly validate and adopt 26.x before deployment |

The project root and Express preset are correctly configured. No project settings were changed.

## 3. Production environment variable names and status

The Production environment was queried with the CLI in read-only mode. Output was filtered to variable names; separate checks returned only presence/format booleans. **No variable values, URI components, hosts, origins, or credential lengths are reproduced.**

### Backend Production names observed

`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `LOG_LEVEL`, `MONGODB_DB_NAME`, `MONGODB_URI`, `NODE_ENV`, `SERVER_URL`.

| Required/configuration item | Status | Safe finding |
|---|---|---|
| `MONGODB_URI` | Present, readiness **partial** | Non-empty; parses as a non-local `mongodb+srv` target. `MONGODB_DB_NAME` is also present. This confirms Atlas-style configuration, not that the host/database is the operator-approved production target; no DB connection was made. |
| `BETTER_AUTH_SECRET` | Present, readiness **unverified** | Value was not inspected or displayed. The existing security-remediation rotation gate cannot be confirmed from a presence check. |
| `BETTER_AUTH_URL` | Present, **misconfigured for Production** | Current Production process configuration is a local HTTP origin, not a deployed HTTPS backend origin. |
| `CLIENT_URL` | Present, **misconfigured for Production** | Current Production process configuration is a local HTTP origin, not the deployed HTTPS frontend origin. |
| `SERVER_URL` | Present, **misconfigured for Production** | Matches the Better Auth base origin, but is currently local HTTP rather than the public backend origin needed for callbacks/IPN. |
| `NODE_ENV` | Present, **misconfigured for Production** | The Production environment process did not resolve to production mode. |

No required backend environment-variable **names** are missing. However, the URL and runtime-mode findings mean that presence alone does not make the backend ready.

### Frontend Production API variable

- `NEXT_PUBLIC_API_BASE_URL`: **Missing** from the `fresh-fly-client` Production environment.
- Consequently, the frontend has no verified Production API base origin to match to the backend's `BETTER_AUTH_URL`.

### Optional integration names absent from backend Production

The queried backend environment did not list `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX`, `GEMINI_API_KEY`, `MAIL_PROVIDER`, or `MAIL_API_KEY`. These are optional for a minimal API deployment, but their dependent features are not configured. In particular, if SSLCommerz is later configured, set `SSLCOMMERZ_SANDBOX` explicitly; the current server code defaults an unset value to live mode.

## 4. MongoDB, Better Auth, and CORS readiness

### MongoDB

- Production environment includes `MONGODB_URI` and `MONGODB_DB_NAME`; a redacted check classified the URI as non-local Atlas SRV configuration.
- No value, host, or database name was emitted, and no connection or data operation was made against that target.
- The intended production cluster/database cannot be attested without an approved target reference from the operator. Treat this check as **partial**, not a confirmation that the selected Atlas database is the correct production target.

### Better Auth and CORS

- The backend project has `BETTER_AUTH_URL`, `CLIENT_URL`, and `SERVER_URL`, but their effective Production configuration is local HTTP. These origins are **not ready** for the separately hosted Vercel applications.
- `SERVER_URL` and `BETTER_AUTH_URL` are consistent with each other, but both fail the production-origin requirement.
- The frontend Production environment lacks `NEXT_PUBLIC_API_BASE_URL`, so the browser API/auth origin cannot be matched to the backend.
- `NODE_ENV` is not production. Do not rely on the current Production environment to use the intended production-only CORS allowlist and auth behavior.
- `BETTER_AUTH_SECRET` is present by name only; its value/rotation status remains unverified.

**Result: BLOCKED.** Before deployment, configure matching HTTPS origins: backend `BETTER_AUTH_URL`/`SERVER_URL`, frontend `CLIENT_URL`, and frontend-project `NEXT_PUBLIC_API_BASE_URL` pointing to the backend. Set `NODE_ENV` to production and have the operator confirm the Better Auth secret has passed the existing rotation gate. No origin strings or secret values are included here.

## 5. Step 04B process-lifecycle investigation

A controlled local reproduction used an intentionally unreachable loopback MongoDB URI (`127.0.0.1`, port `1`), not the Vercel Production target:

1. Importing the Express app and requesting `/health` returned HTTP 200.
2. After closing the temporary HTTP listener, active resources included a TCP socket and timers.
3. Closing the database clients removed the TCP/timer resources, leaving only terminal pipes.
4. Better Auth emitted asynchronous MongoDB index-creation failures after the clients were closed (`MongoTopologyClosedError`).

This indicates that constructing the Better Auth MongoDB adapter during app import initiates asynchronous index-creation work. The `/health` handler itself does not query MongoDB, but importing the app can still start that adapter work. It explains the lingering handles observed in Step 04B; it also means a cold Vercel instance may initiate index operations in the background. Before deployment, confirm the adapter's startup/index behavior and how required indexes will be handled under the production database policy. No schema/index change was made or attempted in this controlled reproduction.

**Prior-run caveat:** the Step 04B smoke attempt imported the app while normal local dotenv files were available. In light of this finding, that earlier run may have attempted Better Auth index creation against the locally configured MongoDB target. The request exercised only `/health`; no business write or seed endpoint was called. Whether any index operation completed is unknown, and database state was not inspected or altered during this 04C audit.

## 6. Deployment readiness and next required action

**Production deployment is blocked. Do not deploy yet.** The backend project root and framework are correct, and the required backend variable names exist, but:

1. Replace the Production local-HTTP origin configuration with the actual public HTTPS frontend/backend origins, and set `NODE_ENV` to production.
2. Add `NEXT_PUBLIC_API_BASE_URL` to the frontend project's Production environment and ensure it targets the backend origin.
3. Set the backend project runtime to Node.js `24.x` to match the currently validated local runtime, or separately validate and explicitly standardize on the currently configured `26.x`.
4. Have the operator verify the Production Atlas cluster/database is the approved production target without disclosing the URI, and confirm the Better Auth secret rotation requirement.
5. Resolve the Better Auth import-time index-creation behavior under the production DB/index-management policy before relying on cold starts.
6. If payment functionality is to be enabled, configure the paired server-only SSLCommerz names and explicitly select sandbox mode for staging; do not rely on the code default.
7. After configuration, repeat the read-only settings/name/origin checks and run a Vercel preview validation. Only if those checks pass should deployment be considered. At that point, obtain explicit user confirmation before any Production deployment.

No deployment confirmation is requested now because the verified configuration is incomplete. No deployment was performed.

---

**Step 04C result: `BLOCKED — configuration corrections and lifecycle/index policy review required`.** This report is the only file created for this step; no Vercel project settings, environment values, application source, or database contents were changed.
