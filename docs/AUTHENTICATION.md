# Authentication — Fresh Fly

> **Better Auth is the decided auth solution (scaffolded 2026-12-20, Prompt 02).** Configuration exists; complete auth flows, protected routes, and RBAC are a **separate later step** — not implemented yet.

## Strategy (verified against official Better Auth 1.7.31 docs, 2026-12-20)
- **Server:** `FreshFly-server/src/lib/auth.ts` — `betterAuth({ database, emailAndPassword: { enabled: true }, secret, baseURL, trustedOrigins: [CLIENT_URL] })`.
- **Google OAuth:** enabled only when the server has both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; the client calls Better Auth's `signIn.social`. Google must allow the exact backend callback `<BETTER_AUTH_URL>/api/auth/callback/google` on the **same Web OAuth client** as that client ID. The current production backend sends `https://freshfly-server-zeta.vercel.app/api/auth/callback/google`; local development currently sends `http://localhost:4001/api/auth/callback/google`. The current frontend origin is `https://fresh-fly.vercel.app`. These callback values were confirmed from the OAuth initiation responses; a completed Google account sign-in still requires a browser test. If Google's error page says `redirect_uri_mismatch`, add the exact callback shown in its error details (or the backend startup log) to Google Cloud Console → APIs & Services → Credentials → matching OAuth 2.0 Client ID → Authorized redirect URIs. Do not register the frontend URL or an old backend hostname. Consent-screen Testing mode separately requires signing-in accounts to be listed as test users. Full setup: `FreshFly-server/docs/AUTHENTICATION_ENVIRONMENT_SETUP.md` §2.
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
