# Fresh Fly — Post-Database Step 04B Report
## Vercel Backend Deployment Preparation

- **Date:** 2026-12-24
- **Decision:** Deploy `FreshFly-server/` as a separate Vercel Express project.
- **Scope:** Serverless compatibility, Vercel entry/routing, MongoDB reuse, auth/CORS, server-dependent features, project settings, and focused validation.
- **Deployment:** Not performed. Environment files and frontend files were not changed. No secrets or credential values are included.
- **Overall assessment:** **Vercel-compatible by the native Express integration; deployment remains unverified.** The existing app entry is already recognizable by Vercel, so no additional `api/` wrapper or `vercel.json` is required.

---

## 1. Vercel compatibility assessment

Vercel's current Express integration supports an Express app at `src/app.ts` when it imports Express and exports the app. The existing `FreshFly-server/src/app.ts` meets that contract:

- It creates and configures the Express app, then `export default app`.
- It does not call `listen()`, register process signal handlers, or explicitly open a database connection at import.
- It contains the middleware and route mounts that Vercel should execute as one Express Function.

`FreshFly-server/src/index.ts` is the local long-running Node entry: it calls `app.listen()`, warms Mongoose, and registers SIGTERM/SIGINT handlers. It remains appropriate for `npm run dev` / `npm start`, but is not the selected Vercel application entry. Vercel should detect `src/app.ts` instead.

**No source or Vercel routing config was added.** Vercel's Express adapter serves the Express application as a single function and forwards its request paths to Express. A separate catch-all rewrite would be redundant and could interfere with original route paths.

References consulted:

- [Vercel: Deploy an Express App](https://vercel.com/docs/frameworks/backend/express)
- [Vercel: Node.js Runtime](https://vercel.com/docs/functions/runtimes/node-js)
- [Vercel: Supported Node.js Versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## 2. Files created or modified

| File | Change |
|---|---|
| `docs/POST_DATABASE_STEP_04B_REPORT.md` | Created this preparation report. |
| `FreshFly-server/src/app.ts` | No change; existing default-exported Express app is the Vercel entry. |
| `FreshFly-server/src/index.ts` | No change; retained as the local process listener. |
| `FreshFly-server/package.json`, `tsconfig.json` | No change. Existing scripts and TypeScript configuration remain intact. |
| `FreshFly-server/vercel.json`, `FreshFly-server/api/*` | Not created; current Vercel Express auto-detection does not require them. |

The worktree contained numerous pre-existing modifications. They were left untouched.

## 3. Serverless entry point and API routing

### Entry point

- **Vercel-detected Express entry:** `FreshFly-server/src/app.ts`
- **Local process entry:** `FreshFly-server/src/index.ts`
- Vercel project root must be set to `FreshFly-server`, so its framework detection sees the server package and `src/app.ts`.
- Keep Better Auth mounted before body parsers as it is now; keep the CORS and security middleware in the Express app.

### Routes

No route mapping changes are required:

- `GET /health` and `GET /health/database` remain at the server origin root.
- Better Auth remains under `/api/auth/*`.
- All existing REST paths remain under `/api/v1/*`.
- SSLCommerz return/IPN paths remain in the existing `/api/v1/payments/*` router.
- Express's existing not-found and error handlers continue to handle unmatched paths and errors.

No Vercel rewrite should strip or add `/api`, `/api/v1`, or `/api/auth`.

## 4. MongoDB connection behavior

`FreshFly-server/src/config/db.ts` already uses serverless-appropriate reuse:

- The official `MongoClient`, used by the Better Auth MongoDB adapter, is created once at module scope with `maxPoolSize: 10`; construction does not itself issue a database operation.
- Mongoose maintains a `{ connection, promise }` cache on `globalThis`, so warm invocations in the same function instance share the connection and concurrent first connects share the in-flight promise.
- A failed Mongoose connection clears the cached promise/connection so a later request can retry.
- Both clients connect lazily. The Vercel `src/app.ts` entry does not run the local `src/index.ts` Mongoose warm-up.
- Each cold Vercel function instance still has its own clients/pools; the two client pools can together allow up to 20 pooled connections per warm instance. Plan Atlas connection capacity for scale-out rather than assuming one global pool.
- Production Mongoose `autoIndex` is disabled; the existing reviewed production-index process remains necessary.

No database schema or connection logic was changed for this step.

## 5. Better Auth, cookies, and CORS

The current Express app and Better Auth setup are retained:

- CORS allows the exact configured `CLIENT_URL` in production and enables credentials without a wildcard origin.
- Better Auth is mounted before JSON parsing through `toNodeHandler(auth)`.
- Better Auth uses `BETTER_AUTH_URL` and configured trusted origins; production cookie settings are `httpOnly`, `Secure`, and `SameSite=None` for cross-origin HTTPS use.
- REST and Better Auth continue to share the same server origin.

These settings are compatible with a Vercel Express Function at code level. Production `CLIENT_URL`, `BETTER_AUTH_URL`, callback host, and browser cookie behavior still require environment configuration and post-deploy smoke testing; no deployed auth flow was tested here.

## 6. File uploads, background work, and server-dependent features

| Feature | Finding |
|---|---|
| File uploads / persistent local files | No upload route or storage integration is present in the server. `STORAGE_*` names exist in env parsing, but there is no file-storage implementation to migrate. Vercel function filesystems must not be treated as durable storage; future uploads need external object storage. |
| Scheduled/background jobs | No recurring job or in-process scheduler was found. Order payment expiry is lazy and runs during relevant order/payment operations; it does not depend on a resident process or cron. No schedule configuration is required for current behavior. |
| Process lifecycle | SIGTERM/SIGINT graceful shutdown is in `src/index.ts`, not the Vercel app entry. Vercel manages function lifecycle; do not close shared database clients after each request. |
| Rate limiting | Current counters are in-memory maps and therefore per warm function instance. Vercel scale-out does not provide a globally shared limit; cold starts reset counters. This is a security/consistency limitation, not removed here. |
| Client IP / proxy | Express `trust proxy` is not set. Verify `req.ip` and rate-limit keys on Vercel before relying on IP-based limits; configure a narrowly trusted proxy chain only after confirming Vercel's request-header behavior. |
| Long-running work | Current payment/AI provider requests use bounded calls, but no Vercel function duration override is configured. Verify plan limits against worst-case end-to-end request times before enabling those flows broadly. |

The above limitations are documented rather than silently removed or changed.

## 7. Health-check behavior

- `GET /health` is liveness-only and does not query MongoDB. Vercel monitoring can check `<backend-origin>/health`.
- `GET /health/database` probes the official MongoDB driver and returns HTTP 503 when the probe fails.
- Both routes are registered before the `/api/v1` router and remain reachable through the same Express Function.

Source inspection confirms route placement and behavior. A local in-process request to `/health` returned HTTP 200 with the expected success envelope and `status: ok`. After the temporary HTTP listener was closed, the Node process remained alive until terminated; the outstanding handle was not isolated. This does not invalidate the HTTP response, but the process-lifecycle detail and deployed behavior still need verification. The health handler itself did not call a database route, and no database mutation was attempted.

## 8. Required environment-variable names

Configure these in the **backend Vercel project's server-side environment settings only**. No values are shown.

### Required by the current server env schema

- `MONGODB_URI`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `CLIENT_URL`

Set `NODE_ENV` to production for the production environment. `SERVER_URL` is optional to the schema but should be configured to the public backend origin for SSLCommerz callbacks/IPN. `PORT` is managed by the serverless platform; the app's local default is for the local listener.

### Optional when enabling their features

- Google OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- SSLCommerz: `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX`
- Gemini: `GEMINI_API_KEY`, `GEMINI_MODEL`
- Delivery defaults, if used: `DELIVERY_COVERAGE_AREAS`, `DELIVERY_FEE_STANDARD_POISHA`, `DELIVERY_FEE_EXPRESS_POISHA`

`MAIL_PROVIDER` and `MAIL_API_KEY` are accepted by env parsing but are not consumed by a mail integration. Do not add frontend-prefixed copies of backend credentials. Do not configure one-time `ADMIN_BOOTSTRAP_EMAIL` or `ADMIN_BOOTSTRAP_PASSWORD` as persistent runtime variables.

## 9. Vercel project settings

Create/link the backend as a **separate Vercel project** from the frontend. Set:

| Setting | Recommended value |
|---|---|
| Root Directory | `FreshFly-server` |
| Framework Preset | Express (auto-detected from `src/app.ts`) |
| Install Command | Default/auto-detected `npm install` from `FreshFly-server/package-lock.json` |
| Build Command | Default/auto-detected; do not override for the Express Function |
| Output Directory | Default/none; there is no static output directory |
| Function runtime | Node.js |
| Node.js version | Select `24.x` to match the repository's documented Node 24 development target. `package.json` does not pin `engines.node`; current Vercel documentation says new projects default to `26.x`, so this must be explicit in project settings unless separately pinned in package metadata. |

`npm run build` is the repository's TypeScript compile check and emits `dist/`; that directory is **not** the Vercel output directory for this Express deployment. Run this check in local/CI validation, but don't configure it as a static-output build. No `vercel.json` is needed for the Express preset. Do not use the frontend's `FreshFly-client` root for this project.

## 10. Focused validation

| Check | Result |
|---|---|
| Server `npm run typecheck` | **Passed** |
| Server `npm run build` | **Passed** |
| Static entry/routing review against current Vercel Express documentation | **Passed**; `src/app.ts` matches the documented Express entry shape. |
| Local in-process `GET /health` smoke | **HTTP check passed** (200, success envelope, `status: ok`); the Node process did not exit after listener close and was terminated, so an outstanding runtime handle remains unexplained. |
| Full tests / `vercel build` / hosted smoke test / deployment | **Not run** |

The build output is ignored under `dist/`. No Vercel CLI build or deployment was initiated.

## 11. Remaining deployment blockers

1. Configure and verify the backend Vercel project's root, Express preset, Node.js 24.x, deployment domain, and server environment variables. No dashboard state was changed or inspected.
2. Verify a deployed `GET /health`, `GET /health/database`, one `/api/v1/*` route, and Better Auth session/cookie flow before production use.
3. Investigate why the local smoke-test process remained alive after its HTTP listener closed; its outstanding handle was not identified. Confirm that no unexpected connection or timer lifecycle affects preview invocations.
4. Confirm `req.ip` behavior behind Vercel and decide whether the current per-instance in-memory rate limits are sufficient; adopt a shared limiter or platform-level control if global limits are required.
5. Confirm function duration and dependency bundle limits with a Vercel build/preview deployment.
6. Keep SSLCommerz in sandbox until authorized staging tests confirm public callbacks/IPN. Production URL/credential configuration remains an operator task from Step 04A.
7. External object storage remains unimplemented; do not add uploads that write to a Vercel function's local filesystem.
8. Email delivery is not implemented. This does not prevent the Express Function from serving current routes, but reset/verification email features cannot be considered deployment-ready.

---

**Step 04B preparation: code-level Vercel Express entry is ready without extra routing files. Deployment is not verified and was not performed.** Stop here; no Step 04C work was started.
