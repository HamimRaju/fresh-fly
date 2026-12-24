# Step 03 Phase 1 — Core Authentication & Authorization: Implementation Report

**Status: PASS (live-verified against Atlas, 2026-12-22).** `npm test`: 49/49 pass (12 of them live HTTP auth integration), typecheck/lint/build clean.
Phase 1 only. No Google OAuth, no mail delivery, no frontend changes, no business modules.

## 1. Implemented

### A. Better Auth configuration (`src/integrations/better-auth/auth.ts`)
- Email/password enabled; password min 8 / max 128 (Better Auth scrypt hashing server-side; FreshFly code never sees hashes).
- Database-backed sessions; session `expiresIn` 7 days, `updateAge` 1 day (explicit).
- Cookie cache **disabled** — every request re-reads the session/user from DB, so role changes and revocations apply immediately.
- Cookies: `httpOnly`, `SameSite=Lax`, `Secure` when production or base URL is https; single trusted origin `CLIENT_URL`.
- Existing MongoDB adapter + Mongoose infrastructure untouched.

### B/C. Registration, login, logout (Better Auth endpoints under `/api/auth/*`)
- Public sign-up always creates `customer`: `role` is an `additionalField` with `input:false`, `defaultValue:"customer"`; `storeId` likewise `input:false`. Database hooks additionally force `customer`/strip `storeId` on every user create and strip both on every update (defense in depth).
- Live-verified injection behavior: `role:"admin"` at sign-up → account created as `customer`; `storeId` → 400 rejected; unknown `isAdmin` → 422 rejected. Duplicate sign-up creates no second account and does not change the original password (Better Auth anti-enumeration synthetic response).
- Logout via Better Auth sign-out invalidates the session (verified over HTTP).

### D/E. Server-controlled roles + admin bootstrap
- Roles: exactly `customer | store_manager | admin` (`src/common/roles.ts`); unknown/missing stored values normalize to `customer` (least privilege).
- The only writer of `role`/`storeId` is `src/integrations/better-auth/role-assignment.ts` (`assignUserRole`, driver-level, never exposed over HTTP). Customers/admins carry no `storeId`; managers carry exactly one.
- Bootstrap: operator-run CLI `npm run bootstrap:admin` (`src/scripts/bootstrap-admin.ts`). Requires `ADMIN_BOOTSTRAP_EMAIL` + `ADMIN_BOOTSTRAP_PASSWORD` (≥12 chars) supplied for that run only; refuses to run if any admin already exists (no repeated bootstrap, no second admin); no hardcoded/default credentials; promotes an existing customer account without touching its password. The pure guard `evaluateBootstrap` is unit-tested. **Not executed against the shared dev database during Phase 1 verification** (would create a real admin); run it deliberately at deployment.

### F/G. Authorization middleware + ownership foundation
- `src/middlewares/authenticate.ts`: tolerant session resolution from the real signed cookie (`auth.api.getSession` + `fromNodeHeaders`); `requireAuth` → 401.
- `src/middlewares/authorize.ts`: `requireRole(...)`, `requireCustomer/requireStoreManager/requireAdmin/requireAnyRole` → 401 unauthenticated / 403 wrong role. Ownership primitives `canAccessStore/assertCanAccessStore` (admin any; manager own store only; customer none), `scopedStoreId`, `canAccessOwnResource/assertCanAccessOwnResource` — all read identity from the server-side session record, never from the request. Role gates do not replace per-resource ownership checks (services must still assert).

### H. Custom API (envelope, under `/api/v1/*`)
- `GET /api/v1/users/me` — own profile incl. read-only `role`/`storeId` echo (explicit whitelist DTO; no hashes/secrets).
- `PATCH /api/v1/users/me` — `name`/`image` only; strict zod schema rejects `role`/`storeId`/`email`/etc. with 400; hooks strip them regardless.
- Better Auth stays under `/api/auth/*`; existing auth rate limiter (100/min/IP on `/api/auth`) unchanged.

## 2. Files created/modified

Created: `src/common/roles.ts`, `src/integrations/better-auth/role-assignment.ts`, `src/middlewares/authenticate.ts`, `src/middlewares/authorize.ts`, `src/modules/users/{users.routes,users.service,users.validator}.ts`, `src/scripts/bootstrap-admin.ts`, `tests/unit/authz.test.ts`, `tests/integration/auth.test.ts`, this report.
Modified: `src/integrations/better-auth/auth.ts`, `src/config/env.ts` (+ optional `ADMIN_BOOTSTRAP_*`), `src/modules/router.ts` (mount users), `package.json` (test list + `bootstrap:admin`), `docs/AUTHENTICATION_TESTING_REPORT.md`, `docs/AUTHENTICATION_ENVIRONMENT_SETUP.md`, `docs/ROLE_PERMISSION_MATRIX.md`.

No frontend files touched. No new dependencies.

## 3. API contract summary

| Endpoint | Auth | Behavior |
|---|---|---|
| `POST /api/auth/sign-up/email` | public | Creates `customer` only; privileged fields stripped/rejected |
| `POST /api/auth/sign-in/email` | public | 200 + session cookie; invalid → 401 |
| `POST /api/auth/sign-out` | session | Invalidates session |
| `GET /api/auth/get-session` | cookie | Better Auth session payload (role included, read-only) |
| `GET /api/v1/users/me` | any role | Whitelisted profile DTO |
| `PATCH /api/v1/users/me` | any role | name/image only; strict schema |

## 4. Security decisions & limitations

- Server is the only role authority; clients can never set `role`/`storeId` (schema `input:false` + hooks + strict profile validator + trusted writer only).
- No cookie cache → no stale-role window.
- **Out of scope / unresolved:** Google OAuth (no provider configured — later phase); email verification & password-reset **delivery** (no mail provider chosen, Step 01 D3); admin HTTP endpoints for role management (later phase — assignment is currently operator/CLI-level only); account deletion retention (D7 undecided); per-IP rate limiting is in-memory per instance (serverless caveat from Step 02).
- **Local DNS:** this machine's system DNS is broken. Application code was not modified for it (no hardcoded resolvers). Live verification ran the test process with an opt-in, test-only resolver override (Phase 0 precedent) — see AUTHENTICATION_ENVIRONMENT_SETUP.md. On any network with working DNS the app needs no workaround.

## 5. Test evidence

- Unit: `tests/unit/authz.test.ts` — role vocabulary/normalization, requireRole 401/403 matrix, store ownership helpers, profile DTO whitelist + strict validator, bootstrap guard (incl. no-credential-echo).
- Live HTTP integration: `tests/integration/auth.test.ts` (12 tests) against the real Express app + Better Auth handler on Atlas: registration, injection rejection/stripping, duplicate registration, login, invalid login, logout, valid/invalid/expired session via real signed cookies, sensitive-field exclusion, PATCH escalation rejection, unauthenticated 401, customer→manager/admin 403, manager→admin 403, manager own-store/other-store, admin access. Role gates are exercised through production middleware mounted on a test-only probe app (production business routes don't exist yet); `/users/me` is the real route.
- Cleanup verified: after-hook asserts zero residual test users (user/account/session/verification deleted).
- Final counts (2026-12-22, live Atlas run): `npm test` **49 tests, 49 pass, 0 fail, 0 skipped** (includes the 12 live auth integration tests and 14 new authz unit tests) · `npm run typecheck` PASS · `npm run lint` PASS · `npm run build` PASS. Full table in `AUTHENTICATION_TESTING_REPORT.md`.

## 6. Verdict

Phase 1: **PASS**. Stopping here per instructions — **Phase 2 not started, awaiting approval.**
