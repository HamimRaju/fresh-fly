# Authentication — Fresh Fly

> **Better Auth is the decided auth solution (scaffolded 2026-12-20, Prompt 02).** Configuration exists; complete auth flows, protected routes, and RBAC are a **separate later step** — not implemented yet.

## Strategy (verified against official Better Auth 1.7.31 docs, 2026-12-20)
- **Server:** `FreshFly-server/src/lib/auth.ts` — `betterAuth({ database, emailAndPassword: { enabled: true }, secret, baseURL, trustedOrigins: [CLIENT_URL] })`.
- **Google OAuth (configured 2026-12-22):** registered conditionally in `src/integrations/better-auth/auth.ts` only when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (env validation rejects a half-pair; blank = unset). Redirect URI is the Better Auth convention `<BETTER_AUTH_URL>/api/auth/callback/google` (`GOOGLE_OAUTH_REDIRECT_URI`, set explicitly). `BETTER_AUTH_URL` is the **backend** origin — never the frontend `CLIENT_URL` origin. No frontend code was changed for this; a live Google sign-in has **not** been tested yet. Remaining deployment steps: register the redirect URI (production backend origin, plus `http://localhost:4000/api/auth/callback/google` for local dev) and authorized origins in Google Cloud console, complete/publish the OAuth consent screen (or add test users while in Testing), and set both Google vars in the backend host's secret store. See `FreshFly-server/docs/AUTHENTICATION_ENVIRONMENT_SETUP.md` §2. **Troubleshooting `Error 400: redirect_uri_mismatch`:** Google rejects the request before this app sees it — the `redirect_uri` the server sends (`<BETTER_AUTH_URL>/api/auth/callback/google`, logged at server startup when Google is configured) is not listed under **Authorized redirect URIs** of the Web OAuth client matching `GOOGLE_CLIENT_ID`. Fix in Google Cloud console (not in code): add the exact logged URI for the environment in use — `http://localhost:4000/api/auth/callback/google` locally and/or `https://fresh-fly-server.vercel.app/api/auth/callback/google` in production — to that same client, save, and retry (a `:3000` frontend URI, a trailing slash, or registering it on a different OAuth client all still mismatch). This is distinct from consent-screen "Testing" mode, which blocks unlisted test users with a different error.
- **MongoDB adapter:** `mongodbAdapter(getDb(), { client })` from `better-auth/adapters/mongodb` over the shared official `mongodb` driver client (`src/config/db.ts`). Passing `client` enables transactions (Atlas replica set ✓). Collections: Better Auth core `user`/`session`/`account`/`verification`.
- **Express:** `app.all("/api/auth/{*any}", toNodeHandler(auth))` from `better-auth/node` (Express 5 syntax), mounted **before** `express.json()` in `src/app.ts`; verify at `/api/auth/ok` → `{ok:true}`.
- **React client:** `createAuthClient` from `better-auth/react` in `FreshFly-client/src/lib/auth-client.ts`, `baseURL` = `VITE_API_BASE_URL` (server origin). Exports `signIn/signUp/signOut/useSession` — **not yet wired to any UI**.
- **Session:** Better Auth-managed server-side sessions via secure httpOnly cookies (inferred defaults — confirm cookie/session options in the auth-implementation step against the installed version's docs; do not assume custom options exist).

## Flows (to implement in the auth step)
Better Auth email/password sign-up/sign-in/sign-out via the client above; role assignment rules: customers self-register as customer; Store Manager/Admin accounts created/approved by Admin (never trust client-supplied role escalation). Password hashing is handled by Better Auth server-side — never store/return plain passwords.

## Session management
Better Auth sessions above; restore identity via `useSession()`/`auth.api.getSession`. Frontend stores no auth secrets; CORS uses `credentials: true` with the exact `CLIENT_URL` origin (see BACKEND_ARCHITECTURE.md). Session expiry/refresh options: confirm at implementation step.

## RBAC
Roles: `customer | storeManager | admin`. Permission matrix lives server-side; frontend route guards are UX only.

## Protected routes (frontend)
Customer: cart/checkout/orders/profile. Store Manager/Admin sections: guarded by role; unauthenticated → login, wrong role → forbidden/home.

## Backend authorization
Auth middleware on every protected endpoint; `requireRole(...)` + ownership checks in services (e.g. product/store/order belongs to caller's store). Deny by default.

## Store Manager ownership restrictions
Store Manager can read/update only stores where `owner == user.id`, their products/stock, and orders for those stores. Cross-store ids → 403/404 (no existence leak where practical).

## Admin permissions
Full user/role management, all stores/categories/products/orders/payments, dashboards.

## Security considerations
Rate-limit login/register; generic credential errors; validate/sanitise all input; CORS allow-list; secrets server-env only; audit role changes. Never trust frontend role information.
