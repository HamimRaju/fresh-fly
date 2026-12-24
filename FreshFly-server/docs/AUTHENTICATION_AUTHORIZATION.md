# FreshFly — Authentication & Authorization Architecture (Step 01 Planning)

**Status:** Plan only. Server scaffold today: Better Auth 1.7.31, `mongodbAdapter`, email+password enabled, trusted origin = `CLIENT_URL`, secret/url from validated env (`src/lib/auth.ts`). No Google provider, no mail sender, no role field, no guards exist yet.

## 1. Principles

1. **The server owns identity and role.** The client registration form currently offers Normal User / Store Manager and then *discards* the choice (`RegisterForm.tsx`). That behaviour is correct to keep on the client: **any role sent by the client is ignored by the server.**
2. **Authentication ≠ authorization.** Better Auth proves *who*; FreshFly guards prove *what they may do* (`requireRole`, ownership checks in services).
3. **Default-deny:** every `/api/v1` route declares its auth requirement explicitly; unlisted = authenticated-customer minimum unless marked public.
4. Sessions are httpOnly cookies (Better Auth default); the client never sees session tokens and the server never accepts a role claim from a header/body.

## 2. Authentication (Better Auth)

| Flow | Provider/config | Notes |
|---|---|---|
| Email + password sign-in/up | `emailAndPassword.enabled` *(exists)* | Server-side password policy enforced by Better Auth config; client validation is UX only. Rate-limited. |
| Google OAuth | `socialProviders.google` with client id/secret from env *(planned)* | Client call already exists (`useGoogleAuth`); surfaces "unavailable" until configured. Callback URLs locked to server origin. |
| Password reset request | `requestPasswordReset` → mailer sends link to **`/reset-password?token=…`** on the client | The `/reset-password` landing page now exists on the frontend (UI shell, stabilization phase); remaining work is server mail + `authClient.resetPassword({ newPassword, token })` wiring. Token single-use/expiry per Better Auth defaults. |
| Session | Cookie session via adapter (`session` collection) | `useSession` on client; server resolves via `auth.api.getSession({ headers })` in middleware. |
| Sign-out / revoke | Better Auth session APIs | Manager-settings "revoke other sessions" UI maps to real endpoints later. |
| Trusted origins / CSRF | `trustedOrigins: [CLIENT_URL]` *(exists)* | Better Auth origin checks are the CSRF defence for cookie auth (see `SECURITY_ARCHITECTURE.md`). |

**Env additions (Step 02, all server-only):** `GOOGLE_CLIENT_ID/SECRET`, mail provider keys, `BETTER_AUTH_URL` already present. None reach the client bundle.

## 3. Roles — server-controlled

Enum: **`customer` | `store_manager` | `admin`** — stored on the user record as a Better Auth `additionalField` with `input: false` (not client-settable), default `customer`.

| Role | How it comes to exist | Never |
|---|---|---|
| `customer` | Default on every self-registration (email or Google) | — |
| `store_manager` | **Admin-created / admin-approved** accounts, linked to exactly one store (`storeId` on user or `managerId` on store — one canonical direction chosen in DATABASE doc) | Self-registration, even though the UI picker exists — the picker becomes informational or is removed at integration; if kept for UX it must not reach the server as authority |
| `admin` | Seeded/operated out-of-band only | Registration, promotion endpoints reachable by non-admins, env-only superuser passwords in code |

Role changes happen **only** through admin endpoints (audited), never through profile PATCH. The session payload must expose `role` (and manager's `storeId`) read-only to the client for routing/UX — the server re-reads it from DB/session on every protected request regardless.

## 4. Authorization model

Two independent checks, both mandatory:

1. **Role gate (middleware):** `requireRole('admin')`, `requireRole('store_manager')`, `requireAuth` (any authenticated role). Public routes (catalogue browsing, categories, stores list-for-shop) opt out explicitly.
2. **Ownership (service layer):** after loading the resource, verify the caller may touch *this* record:
   - Customer: `order.userId === caller.id`, own cart/wishlist/addresses/tickets only.
   - Store manager: `product.storeId === caller.storeId`, order fulfilment groups filtered to own store, own-store tickets/sales only. A manager with a valid role but another store's id gets **404/403** (no existence leak where practical).
   - Admin: unrestricted within admin modules, still validated input.
3. **Route protection on the client is UX only.** The Next.js app today has no guards (audit Critical #1); server enforcement is the security boundary, and client guards/redirect-by-role are added during integration (admin→`/admin`, manager→`/store-manager`, customer→`/dashboard` after login).

### Route-group matrix (summary — normative table in `API_SPECIFICATION.md`)

| Area | Public | Customer | Store manager | Admin |
|---|---|---|---|---|
| Catalogue/categories/stores (read) | ✔ | ✔ | ✔ | ✔ |
| Cart/wishlist/profile/addresses | | ✔ (own) | | ✔* |
| Orders (customer lifecycle) | | ✔ (own) | own-store groups | ✔ all |
| Manager catalogue/inventory/orders/sales | | | ✔ (own store) | ✔ |
| Admin moderation/analytics/transactions/settings | | | | ✔ |
| Payments initiate/retry | | ✔ (own order) | | ✔ |
| SSLCommerz return/IPN | ✔ (gateway) | | | |
| Support tickets | | ✔ own/create/reply | ✔ own-store read/reply/claim | ✔ all/assign/moderate |
| AI support assistant | | ✔ grounded ask/escalate | | |

\* Admin acting on another user's private data (cart/profile) is **not** granted — admin user management covers status/role fields, not impersonation.

## 5. Session & account security requirements

- httpOnly, `Secure` in production, `SameSite=Lax` (Better Auth defaults; verify at Step 02), rotation on password change/reset.
- Rate limiting + lockout/backoff on sign-in, sign-up, reset-request, reset (see security doc).
- Password change via Better Auth (requires current password for signed-in change); **account deletion** requires re-authentication — retention policy is open decision D7 (block while active orders exist vs anonymise past orders).
- Session list/revoke for signed-in users (manager settings UI) via Better Auth APIs; admin force-logout is a moderation action.

## 6. Frontend contract changes required at integration (not backend-only)

- Registration: stop implying self-service Store Manager; role picker removed or relabelled.
- Login: redirect by server-returned role; `callbackUrl` handling only for same-origin safe paths.
- `/reset-password`: wire `authClient.resetPassword` once mail+endpoint exist (UI shell ready).
- Protected client routes: add guards for UX; never as the only line of defence.
