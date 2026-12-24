# Fresh Fly — Post-Database Step 04A Report
## Production Configuration Audit

- **Date:** 2026-12-24
- **Scope:** Read-only review of production URLs, Better Auth, CORS/cookies, environment-variable contracts, SSLCommerz and mail readiness, API health configuration, and deployment configuration.
- **Method:** Static source/document review and presence-only inspection of local environment files. Secret values and Vercel project identifiers were not printed. No Vercel dashboard/API access, live endpoint calls, email sends, or payment attempts were made.
- **Overall status: `BLOCKED` for production readiness.**

---

## 1. Status summary

| Configuration area | Status | Finding |
|---|---|---|
| Frontend/backend production URLs | **BLOCKED** | No deployed domains or host environment values were verified. Repository examples and local production-shaped URLs are not deployment evidence. |
| Better Auth production URL and trusted origins | **BLOCKED** | The code derives the backend base URL and exact trusted frontend origin from environment variables, but production values and OAuth-console registration are unverified. |
| CORS and cookies | **BLOCKED** | Code-level policy is appropriately explicit and credentialed; production origin matching and browser cookie behavior have not been tested against a deployed pair. |
| Production environment-variable inventory | **BLOCKED** | Code defines the names, but host-side presence, environment scope, and values cannot be confirmed from this checkout. |
| SSLCommerz sandbox/live | **BLOCKED** | The code supports a sandbox/live switch, but no configured credential pair or successful sandbox/IPN verification is established. The local fallback environment selects live mode while credentials are empty. |
| Email provider | **BLOCKED** | There is no mail integration or Better Auth reset-email callback; provider variables are empty locally and in the example file. |
| API base URL and health endpoint | **BLOCKED** | The client has a production fail-fast check and the server exposes health routes, but the deployed API origin and endpoint availability are unverified. |
| Vercel frontend configuration | **BLOCKED** | Next.js is present and Vercel project-link metadata exists locally, but the configured Root Directory, domains, deployment, and production variables cannot be verified. |
| Vercel/backend deployment configuration | **BLOCKED** | Backend host is still undecided; there is no backend Vercel function entry or `vercel.json`. |

“Blocked” here means production readiness is not evidenced; it does not mean the corresponding code path is necessarily defective.

## 2. Production origins and Better Auth

### Expected origin contract

- Client `NEXT_PUBLIC_API_BASE_URL` must be the backend origin only, shared by REST and Better Auth.
- Server `BETTER_AUTH_URL` is the Better Auth/backend base URL. `SERVER_URL` is the public callback/IPN base when configured; payment code falls back to `BETTER_AUTH_URL`.
- Server `CLIENT_URL` must be the exact public frontend origin. Production CORS and Better Auth trusted origins use this value.
- Production URLs must be HTTPS, origin-only (scheme + host, no path), and mutually consistent.

The client `.env.local` and server `.env.local` currently contain local development origins. The server fallback `.env` contains non-local HTTPS-shaped origins, but local files are not proof that those domains resolve, belong to the project, or are configured in a production host. The server's `.env.local` overrides its URL settings for local development. No external URL or deployment was tested.

### Better Auth and session cookies

The source configuration is aligned in principle:

- `BETTER_AUTH_URL` supplies Better Auth's base URL.
- Production trusted origins contain the configured `CLIENT_URL`; local development additionally permits `http://localhost:3000`.
- Session cookies are `httpOnly`; they are `Secure` for production/HTTPS and use `SameSite=None` in that case, with `SameSite=Lax` for local HTTP.
- The Google callback is derived as `<BETTER_AUTH_URL>/api/auth/callback/google`; registration in the matching Google OAuth client and consent-screen readiness remain operator checks.

Production remains **BLOCKED** until deployed URL values are confirmed, the frontend origin is tested as an accepted origin, cookies survive sign-in and authenticated API requests in the target browsers, and any enabled Google OAuth callback is registered and smoke-tested. `src/config/env.ts` validates these settings as URLs and strips trailing slashes, but does not reject a URL containing a path; a path-bearing value would not be an exact browser `Origin` and should not be used.

### CORS

`src/app.ts` allows the exact configured `CLIENT_URL` in production and enables credentials without using `*`. Development also allows the local client origin. This is a **code-level pass**. The production CORS result is **unverified** because the deployed frontend origin, backend origin, and browser request flow were not exercised.

## 3. Environment-variable names

Names below are the configuration contract; no values are included.

### Frontend

| Variable | Requirement |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Required for production builds. Must identify the deployed backend origin; it is public configuration, not a secret. The client throws if it is absent in production. |

`NEXT_PUBLIC_APP_URL` appears in the local client environment but is not consumed by current client source. It is not required by the current app configuration.

### Backend runtime

Required by `FreshFly-server/src/config/env.ts`:

- `MONGODB_URI`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `CLIENT_URL`

Set `NODE_ENV` to `production` on the production host. `PORT` and `MONGODB_DB_NAME` have code defaults; set host/database-specific values deliberately where required. `SERVER_URL` is optional to the schema but should be explicitly configured to the public backend origin for SSLCommerz callbacks and IPN.

### Optional, feature-specific configuration

| Feature | Names | Readiness note |
|---|---|---|
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Must be set as a pair; provider-console redirect URI and authorized origins also need verification. |
| SSLCommerz | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX`, `SERVER_URL` | Credentials are server-only and must be paired. Set the mode explicitly in each environment. |
| Email | `MAIL_PROVIDER`, `MAIL_API_KEY` | Names are accepted by env parsing, but no provider implementation currently consumes them. |

Other environment names exist for AI, delivery, storage, and one-time admin bootstrap; they are outside this configuration audit except that admin-bootstrap credentials must not be put in a deployed runtime environment.

### Documentation mismatches

- The root `README.md` still lists `VITE_API_BASE_URL` and `VITE_APP_URL`; the current Next.js client uses `NEXT_PUBLIC_API_BASE_URL`.
- `FreshFly-client/README.md` is still the Vite template.
- `docs/PAYMENT_INTEGRATION.md` labels SSLCommerz as proposed/not implemented and names `SSLCOMMERZ_BASE_URL`. Current server code implements the payment client and selects gateway URLs using `SSLCOMMERZ_SANDBOX`; `SSLCOMMERZ_BASE_URL` is not in the server schema or payment client.
- Example Vercel-looking origins in documentation and `.env.example` are examples, not evidence that those domains are deployed or valid.

## 4. SSLCommerz sandbox/live readiness

The server implementation selects sandbox or live gateway URLs using `SSLCOMMERZ_SANDBOX` and requires both `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` at initiation. The schema rejects a half-configured credential pair. Payment callback and IPN URLs are built from `SERVER_URL`, with `BETTER_AUTH_URL` as fallback.

**Sandbox: BLOCKED.** The server `.env.example` has blank credential fields and selects sandbox, while the local fallback `.env` has blank credential fields and `SSLCOMMERZ_SANDBOX=false`. The local `.env.local` does not override that mode. With no credentials, payment initiation cannot proceed; with credentials added but the mode left false, code selects the live gateway. No gateway was contacted.

**Production/live: BLOCKED.** Production credential presence, live merchant approval, callback reachability, and IPN delivery have not been verified. Do not enable live payments until sandbox initiation, success/fail/cancel return handling, authoritative IPN validation, and duplicate-callback behavior have been verified in an authorized staging environment. Then provision live credentials only in the backend host's secret store and deliberately select live mode at the launch gate.

## 5. Email-provider readiness

**BLOCKED.** `MAIL_PROVIDER` and `MAIL_API_KEY` are empty in the inspected local/example configuration. More importantly, source search found no mail provider integration, no sender/domain configuration, and no Better Auth `sendResetPassword` callback. The auth configuration disables mandatory email verification. Filling the two environment variables alone would not enable password-reset or verification email delivery. Choose and implement a provider, configure a verified sending identity, then perform an authorized end-to-end mail test before advertising those flows as available. No email was sent during this audit.

## 6. API base and health endpoints

- The client derives its REST/auth base from `NEXT_PUBLIC_API_BASE_URL`; `apiEndpoints.health` exposes `/health` under that same origin. There is no separate health-base variable.
- Production client initialization fails fast when `NEXT_PUBLIC_API_BASE_URL` is missing.
- The server defines `GET /health` for liveness and `GET /health/database` for database availability. The latter returns service-unavailable status when the database probe fails.
- `apiEndpoints.health` maps to `/health`, outside `/api/v1`.

These are **code-level passes**. **Production status remains blocked** until the deployed origin is configured in the frontend host and both endpoints are checked on that deployment. No health request was made for this audit.

## 7. Vercel and backend hosting

### Frontend

The frontend package is a Next.js app with `build` and `start` scripts and a `next.config.ts`. A repository-root `.vercel/project.json` exists as local project-link metadata; it does not establish that the project is deployed, that its Root Directory is `FreshFly-client`, or that any Production environment variables/domains are set. No dashboard or Vercel API was accessed. No `vercel.json` is present; standard Next.js deployment may use Vercel's framework detection, but the actual project settings still require confirmation.

**Status: BLOCKED pending operator verification** of the linked project, Root Directory `FreshFly-client`, production domain, production `NEXT_PUBLIC_API_BASE_URL`, build/deployment result, and server-side CORS/auth origin values.

### Backend

The server provides a Node build/start path and exports its Express app separately from the local listener, but the repository has no backend Vercel function entry under `api/`, no `vercel.json`, and no selected backend host configuration. The README and project instructions still designate the backend host as TBD.

**Status: BLOCKED.** Select a host that supports the API's runtime and public payment callbacks, then provide that host's required entry point/build settings and production environment. If deployed behind a proxy, verify proxy/IP handling and rate-limit behavior; the existing hardening report notes that Express `trust proxy` is not configured in source.

## 8. Prior evidence considered

- Post-Database Step 01 recorded production-host environment values as unverified.
- Step 02 added the centralized API origin and production fail-fast behavior, while explicitly leaving hosted environment values as an operator check.
- Steps 03A–03D and 03E report application integration work, not deployment verification. Step 03E explicitly records that no live browser-to-backend smoke test was performed.
- The prior security/configuration reports also leave production host values, provider-side OAuth setup, and deployment status unverified. Their local configuration findings do not establish current host-dashboard state.

This report does not repeat the database or feature-integration audits.

## 9. Prioritized blockers and recommendations

1. **P0 — Choose and verify deployment targets.** Confirm the actual frontend and backend domains, select the backend host, configure the frontend Root Directory and backend entry/build path, and verify HTTPS deployment. Do not treat example `.vercel.app` origins or local files as proof.
2. **P0 — Configure matching production origins.** Set frontend `NEXT_PUBLIC_API_BASE_URL` to the backend origin; set backend `BETTER_AUTH_URL` and `SERVER_URL` to that backend origin and `CLIENT_URL` to the exact frontend origin. Set `NODE_ENV=production`. Confirm values in the relevant host environments without copying secrets into the repository.
3. **P0 — Resolve secret-rotation launch gate.** Follow the existing security remediation audit: have the operator confirm provider-side rotation and that the production Better Auth secret is not a historical placeholder/unknown credential. Inspect host secrets only through authorized provider tooling; do not export or disclose values.
4. **P0 — Keep SSLCommerz disabled for real customers until verified.** Provision a sandbox credential pair in the backend staging environment and explicitly select sandbox mode. Verify public callback/IPN reachability and a complete sandbox lifecycle before separately provisioning live credentials and enabling live mode.
5. **P1 — Complete auth and origin smoke tests.** Verify email/password session cookies and authenticated REST requests on the deployed frontend/backend pair. If Google sign-in is enabled, register the exact backend callback URI and test it with the intended OAuth consent-screen configuration.
6. **P1 — Implement email before enabling email-dependent flows.** Choose a provider, add the server-side integration and reset callback, verify the sender/domain, and test delivery and reset completion in a non-production environment.
7. **P1 — Verify hosting behavior behind the proxy.** Confirm backend health/readiness endpoints and rate limiting from the deployed platform; address host-specific forwarded-IP/proxy trust configuration before relying on per-IP controls.
8. **P2 — Reconcile deployment/configuration documentation.** Update the stale Vite environment names, client template README, and SSLCommerz proposal/variable notes in a separately authorized documentation change.

---

**Step 04A result: `BLOCKED`.** The source contains usable configuration contracts for API origins, Better Auth, CORS/cookies, health checks, and SSLCommerz mode selection, but production deployment settings and live provider readiness are not evidenced. No configuration or source files were changed by this audit other than this report.
