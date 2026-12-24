# FreshFly — Post-Database Step 01 Report
## Frontend–Backend Integration Review (read-only)

- **Date:** 2026-12-24
- **Scope:** `FreshFly-client/` (Next.js 16, port 3000) ↔ `FreshFly-server/` (Express 5, port 4000)
- **Method:** Static review only. No source/config/env edits, no test suite run, no live server calls.
  Env files were inspected for *key presence and public URL values only* — no secret values are reproduced here.
- **Overall verdict: `BLOCKED`**

---

## 1. Overall integration status

The backend is substantially complete; the frontend is almost entirely **not yet wired to it**.

| Area | Backend (`/api/v1/*` + `/api/auth/*`) | Frontend | Status |
|---|---|---|---|
| Authentication (Better Auth) | Mounted, configured | `signIn` / `signUp` / Google / `signOut` / `useSession` wired | **Working (code-level)** |
| Product catalogue & categories | Public + manager + admin routes exist | Hard-coded mock (`shop-data.ts`, 11 products) | **Not integrated** |
| Store selection | `GET /stores`, delivery coverage | Mock store names derived from mock products | **Not integrated** |
| Cart & wishlist | Customer-only server cart/wishlist | `localStorage` only (`cart-provider.tsx`) | **Not integrated** |
| Checkout & orders | Transactional order placement, cancel/reorder | Demo snapshot to `localStorage`, no API call | **Not integrated** |
| Payment (SSLCommerz) | Initiate/retry/return/IPN implemented server-side | Demo redirect; no gateway session ever created | **Blocked (also unconfigured)** |
| Profile & addresses | `GET/PATCH /users/me`, password, address book, overview | Session prefill only; edits are local mock state | **Not integrated** |
| Admin dashboard | Dashboard/users/orders/payments/reviews/config/reports/audit | Mock data (`admin-data/*`), demo badges | **Not integrated** |
| Store Manager | Dashboard/products/inventory/orders/reports/store | Mock data (`manager-data.ts`) | **Not integrated** |
| Support & AI | Tickets + `POST /ai/ask` | Mock responder/data; contact form has **no backend route at all** | **Not integrated / missing** |

Headline evidence: a search of `FreshFly-client/src` and `FreshFly-client/app` finds **zero `fetch(`/axios calls**.
The only network integration in the entire client is the Better Auth React client.
There is no API client module, no request helper, no envelope unwrapping, and no `credentials: "include"` REST layer.

---

## 2. API configuration review

### 2.1 Client configuration

- `src/lib/auth-client.ts` is the sole consumer of `NEXT_PUBLIC_API_BASE_URL`:
  strips trailing slashes, falls back to `http://localhost:4000` **in development only**.
  In production, if the variable is unset, `baseURL` is `undefined` and Better Auth calls the
  Next.js origin itself (`:3000/api/auth/...`), which 404s (the file's own comment acknowledges this).
- Local `.env.local` (presence-checked, values are public URLs): `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` — aligned with local dev.
- `NEXT_PUBLIC_APP_URL=http://localhost:3000` is defined in `.env.example`/`.env.local` but **never referenced in code** (dead config).
- `next.config.ts` has **no rewrites/proxy** to the backend — all cross-origin traffic is direct browser→server.
  That is workable (CORS + credentials are configured server-side) but means every future REST call must be credentialed and CORS-safe.
- Both packages pin `better-auth ^1.7.31` — versions match.

### 2.2 Server configuration

- `src/app.ts`: Better Auth handler mounted at `/api/auth/{*any}` **before** `express.json()` (correct);
  explicit CORS allowlist with `credentials: true` (never `*`); REST API mounted at `/api/v1` only.
  There is **no** `/api/products`, `/api/orders`, etc. — anything under `/api/*` except `/api/v1/*` and `/api/auth/*` 404s.
- Response envelope (`src/common/envelope.ts`): success `{ success: true, data, message? }`,
  lists add `meta: { page, limit, total, totalPages }`, errors `{ success: false, error: { code, message } }`.
  **No frontend code consumes this envelope yet** — the future API layer must unwrap `data`/`meta` and map `error.code/message`.
- Env layering (presence-only check): local `FreshFly-server/.env.local` overrides `BETTER_AUTH_URL`/`SERVER_URL` to
  `http://localhost:4000` and `CLIENT_URL` to `http://localhost:3000` (aligned for local dev).
  The fallback `.env` holds production-shaped URLs (`https://fresh-fly-server.vercel.app`, `https://fresh-fly.vercel.app`),
  Google credentials **set**, Gemini key **set**, SSLCommerz credentials **empty with `SSLCOMMERZ_SANDBOX=false`**,
  mail/storage **empty**. `SSLCOMMERZ_SANDBOX=false` + empty credentials means live-mode URLs with no store —
  payment initiation will fail with "Payment gateway is not configured" until provisioned (and sandbox should be preferred for testing).
  Production hosting env (Vercel/host dashboard) cannot be verified from this repo — **unverified**.

---

## 3. Authentication integration (Better Auth)

### Working (wired end-to-end in code)

- `LoginForm.tsx` → `signIn.email({ email, password, rememberMe })`; `RegisterForm.tsx` → `signUp.email({ name, email, password, image })`.
- `useGoogleAuth.ts` → `signIn.social({ provider: "google", callbackURL: <absolute client callback>, errorCallbackURL })` (open-redirect guard present).
- `signOut()` used consistently (Navbar, customer sidebar, Admin/Manager shells, settings pages).
- `useSession()` used for display/prefill only (Navbar, dashboard greeting, checkout name/email prefill, shells' email label).
- Server (`src/integrations/better-auth/auth.ts`): DB sessions, cookie cache disabled, `httpOnly` cookies,
  `SameSite=None; Secure` when production/https else `Lax`, trusted origins = `CLIENT_URL` (+ localhost:3000 outside production),
  `role`/`storeId` are `input: false` and forced by database hooks — the client correctly never sends a trusted role claim.
- REST auth: `authenticate.ts` resolves the session from the real cookie via `auth.api.getSession`; `requireAuth`/`requireRole` gate routers server-side.

### Incomplete / mismatched

1. **Password reset is a dead end on both sides.**
   - Client: `ForgotPasswordForm` calls `authClient.requestPasswordReset(...)`, but `ResetPasswordForm` never calls
     `authClient.resetPassword(...)` (explicit TODO stub; submitting shows "Not enabled yet").
   - Server: `auth.ts` defines **no `sendResetPassword` callback**, and no mail provider is configured (`MAIL_PROVIDER`/`MAIL_API_KEY` empty).
     So even the "Check your inbox" success state is unverifiable — no email delivery path exists.
2. **Registration role choice is not honoured.** `RoleSelector` requires choosing "Normal User" vs "Store Manager",
   but the selection is deliberately not sent; the server forces `customer` for every sign-up.
   A user picking "Store Manager" silently gets a customer account (secure, but a UX/contract mismatch to resolve explicitly).
3. **No client-side route protection.** There is no `middleware.ts`; `app/admin/layout.tsx` and `app/store-manager/layout.tsx`
   render their shells unconditionally (both shells carry `TODO(phase-2): gate this segment server-side to role=...` and fall back to mock identity).
   Anyone — signed-out or customer — can open `/admin/*` and `/store-manager/*` today. Harmless while data is mock,
   but it must be fixed *before* real data is wired (server-side RBAC already enforces correctly, so this is a UX/defense-in-depth gap, not a data leak today).
4. **Minor copy/policy drift:** reset page copy says "at least 6 characters" vs server policy 8 (`PASSWORD_POLICY`);
   client sign-in validation allows 6 chars (comment says intentional for legacy accounts) while registration enforces 8 + upper/lower.

**Status: PARTIAL — sign-in/sign-up/Google/session display work in code; password reset and role/route gating do not.**

---

## 4. Endpoint mapping audit

Because there are no live REST calls, there are no runtime 404s to observe — but the client's own `TODO(phase-2)` path comments
are systematically wrong against the real router (`src/modules/router.ts`), and would 404 if implemented literally:

| Client TODO/comment says | Actual backend route | Verdict |
|---|---|---|
| `GET /api/products`, `GET /api/products/:id` | `GET /api/v1/products`, `GET /api/v1/products/:id` (id **or slug**) | Missing `/v1` |
| `GET /api/orders`, `POST /api/orders`, `GET /api/orders/:id` | `/api/v1/orders...` | Missing `/v1` |
| `GET /api/wishlist` | `GET /api/v1/wishlist` | Missing `/v1` |
| `GET/PATCH /api/admin/*` (overview, analytics, customers, transactions, settings, support-tickets) | `/api/v1/admin/dashboard`, `/reports/:kind`, `/users`, `/payments`... — **no** `/admin/customers`, `/admin/store-managers`, `/admin/overview`, `/admin/analytics`, `/admin/transactions`, `/admin/settings`, `/admin/support-tickets` routes | Missing `/v1` **and** several paths don't exist |
| `GET /api/store-manager/*`, `PUT /api/store/profile`, `POST /api/store/products` | `/api/v1/store-manager/...`, `PUT /api/v1/store-manager/store`, `POST /api/v1/store-manager/products` (+ `/inventory/...`) | Missing `/v1` + wrong sub-paths |
| `PATCH /api/users/me`, `POST /api/users/me/password`, `/api/users/me/addresses` | `/api/v1/users/me...` (paths otherwise correct) | Missing `/v1` |
| `POST /api/ai/ask` | `POST /api/v1/ai/ask` | Missing `/v1` |
| `POST /api/contact`, `POST /api/support/requests` | **No contact route exists.** Support is `/api/v1/support/tickets...` | Missing/invented |
| `GET /api/delivery/coverage` | `GET /api/v1/delivery/coverage?address=` | Missing `/v1` |

Actual backend surface (for the Step-02 mapping): `/api/v1/users/me(+password,overview,addresses)`,
`/categories`, `/stores`, `/products(+/:id/reviews)`, `/delivery/coverage`, `/cart(+items,coupon,merge)`,
`/wishlist`, `/coupons/validate`, `/orders(+cancel,reorder)`, `/payments/(initiate,retry,return,ipn)`,
`/store-manager/(dashboard,reports,sales,transactions,orders,store,products,inventory)`,
`/admin/(dashboard,users,orders,payments,reviews,delivery-config,reports,audit-logs)` + admin categories/stores/products/coupons,
`/support/tickets...`, `/ai/ask`. All customer/manager/admin routers are session+role gated server-side.

---

## 5. Data-shape mismatches (would break a naive wiring)

Even with correct paths, the mock shapes diverge from backend DTOs/validators:

| Domain | Frontend (mock) | Backend (actual) | Impact |
|---|---|---|---|
| Product | `id` slug-string (`"avocado"`), `price`/`oldPrice` taka numbers, `category` name, `store` name, single `image`, `addedAt` | `id` ObjectId, `pricePoisha`/`compareAtPoisha` **integers**, `categoryId`, `storeId`+`storeName/storeSlug`, `images[]`, `createdAt`, `inStock` derived | Needs a DTO adapter; prices would be 100× off if mapped naively |
| Shop filters | URL `?category=Dairy & Eggs`, `stores=Fresh Mart,...` (display names) | `category` = slug or ObjectId (`resolveCategoryFilter`); `stores` = slug or ObjectId CSV — **names match nothing**; prices in poisha | Filters silently return empty/`__no_such_category__` |
| Categories | Hard-coded pills with Unsplash images | `GET /categories` → `{id,name,slug,image,sortOrder,isActive}` | Name≠slug for multi-word categories |
| Cart | `Record<productId, qty>` + front-end totals, fees `{standard:40, express:90}` taka, coupon `FRESH10` = 10% hard-coded | Server cart recomputes poisha pricing, coupon redemption, delivery fees from config (nullable/fail-closed when unconfigured); guest merge via `POST /cart/merge` | Client totals/fees/coupon must be discarded; server is source of truth |
| Checkout | Free-form fields incl. `email`, `instructions`; payment kinds `"ssl"`/`"cod"` | Strict schema: exactly one of `address` (server shape) or `addressId`, required `idempotencyKey`, `paymentMethod: "cod" \| "sslcommerz"`; client prices/totals **rejected** (`.strict()`) | Payload must be rebuilt; no idempotency key exists client-side today |
| Orders | Statuses `Processing/Confirmed/Shipped/Delivered/Cancelled`, payment `Paid/Unpaid/Pending/Refunded`, methods `"SSLCommerz"`, `"Cash on Delivery"`, `"bKash (SSLCommerz)"`, amounts in taka | Statuses `pending_payment/confirmed/processing/out_for_delivery/delivered/cancelled`, paymentStatus `unpaid/paid`, methods `cod/sslcommerz`, poisha totals, `publicOrderNo` | Status/method vocabularies need mapping; mock order URLs (`FF-...`) don't match `publicOrderNo` |
| Addresses/Profile | `SavedAddress{recipientName, division, district, label, id:"addr-home"}`, phones like `"+880 1711-234567"` (spaces) | Server: `{name, phone, street, apartment?, area?, city, postalCode?, notes?}`, strict BD regex `^(\+880\|0)1[3-9]\d{8}$` (spaced numbers fail), ObjectId ids, default via `/:id/default` | Profile/address forms must be reshaped; `division/district/label/recipientName` have no direct server fields |
| Profile update | Mock form incl. email/dob/gender | `PATCH /users/me` accepts only `name`, `phone`, `image` (strict — `email` etc. → 400) | Must drop unsupported fields |
| Manager/Admin products | SKU-as-id, taka prices, local toggles | `categoryId` ObjectId required, `pricePoisha`, `storeId` never accepted (session-scoped), strict schemas | Forms need category/stock/status remapping |

---

## 6. Working vs incomplete vs unverified

**Working (code-verified, not runtime-tested in this step)**
- Better Auth client/server wiring for email+password sign-in/sign-up, Google social sign-in initiation, sign-out, session display.
- Server CORS/trusted-origin/cookie configuration consistent with a cross-origin `:3000` → `:4000` client.
- Server route surface + RBAC + envelope exist and are internally consistent (per prior backend phases; not re-audited here).

**Incomplete (present as mock/demo or stubs)**
- Everything in §1 marked "Not integrated": catalogue, stores, cart, wishlist, checkout, orders, profile/addresses,
  admin, store-manager, support, AI assistant/meal planner, product reviews, delivery coverage, contact form.
- Password reset (both ends), client-side admin/manager route guards.

**Unverified (cannot be confirmed read-only from the repo)**
- That either server actually runs/answers locally (no live calls made); Better Auth against hosted env (Vercel variables);
  Google OAuth console redirect URIs; mail delivery; SSLCommerz sandbox/live behaviour; Gemini responses;
  whether the seeded production catalogue aligns with mock ids/categories.

---

## 7. Critical blockers

1. **No REST integration layer exists** — zero `fetch` calls outside Better Auth; no API client, no envelope handling,
   no credentialed request helper. Every domain integration is net-new work (Step 02+).
2. **Commerce flow is demo-only** — checkout creates no order and takes no payment; cart/wishlist live only in `localStorage`
   and are lost/mismatched per-device; mock product ids (`"avocado"`, `"addr-home"`) are not backend ObjectIds/slugs.
3. **Payments doubly blocked** — frontend never calls `POST /api/v1/orders` or `POST /api/v1/payments/initiate`,
   and the server's SSLCommerz credentials are empty (with sandbox off), so initiation would fail even if called.
4. **Password reset cannot complete** — client stub + server has no `sendResetPassword`/mail provider.
5. **No client route protection** for `/admin/*` and `/store-manager/*` (no middleware, layouts ungated) —
   must be resolved before wiring real admin/manager data.
6. **Production auth fragility** — without `NEXT_PUBLIC_API_BASE_URL` set in the hosting dashboard, production sign-in targets
   the Next.js origin and fails. Hosting env presence is unverified from the repo.

## 8. Minor issues

- `NEXT_PUBLIC_APP_URL` defined but unused.
- Stale/wrong endpoint paths in ~40 `TODO(phase-2)` comments (missing `/v1`; several admin paths don't exist — see §4).
- Reset-password copy says 6 chars vs server policy 8; sign-in validation (6) vs registration (8+upper/lower) inconsistency.
- Registration "Store Manager" option silently yields a customer account (secure, but misleading UX).
- Hard-coded client delivery fees (40/90) and `FRESH10` coupon fabricate pricing the server intentionally leaves null/fail-closed when unconfigured.
- Mock BD phone with spaces/dashes (`+880 1711-234567`) fails the server's strict regex — display formatting must be separated from stored values.

---

## 9. Recommended fixes (prioritized — for Step 02+, not started here)

**P0 — unblock integration**
1. Add a single typed API client (base URL from `NEXT_PUBLIC_API_BASE_URL`, `credentials: "include"`, envelope unwrap,
   `error.code/message` mapping) and correct all paths to `/api/v1/*` per §4.
2. Wire catalogue first: `GET /api/v1/products` + `/categories` + `/stores` with a DTO adapter
   (poisha→taka display, slug/ObjectId routing, `images[]`), replacing `shop-data.ts`.
3. Wire server cart/wishlist (+ guest-cart merge on login), then checkout (`addressId` or strict address + `idempotencyKey`),
   orders list/detail/cancel/reorder, and payment initiation/retry with server-side status fetch on return.
4. Provision SSLCommerz **sandbox** credentials server-side (`SSLCOMMERZ_SANDBOX=true` for testing); keep secrets server-only.
5. Gate `/admin/*` and `/store-manager/*` by session role (middleware/layout guard) before wiring real data.

**P1 — complete auth/account**
6. Implement password reset end-to-end: server `sendResetPassword` + mail provider; client `authClient.resetPassword({ newPassword, token })`.
7. Resolve registration role UX (either an admin-approved manager-request flow or remove the misleading option) and align password copy to policy 8.
8. Wire profile/addresses (`GET/PATCH /api/v1/users/me`, address book, `POST /me/password`) with reshaped fields and strict BD phone handling.

**P2 — dashboards & extras**
9. Wire admin (`/api/v1/admin/dashboard|users|orders|payments|reports/:kind|audit-logs`, admin stores/categories/products/coupons)
   and store-manager surfaces, retiring `admin-data/*` and `manager-data.ts` mocks; publish the real catalogue seed alignment.
10. Wire support tickets + `POST /api/v1/ai/ask`, product reviews, delivery coverage; decide on a contact endpoint (none exists).
11. Verify production env on the host (`NEXT_PUBLIC_API_BASE_URL`, `BETTER_AUTH_URL`, `CLIENT_URL`, `SERVER_URL`, Google redirect URIs)
    and remove dead config (`NEXT_PUBLIC_APP_URL`) / fix stale TODO paths.

---

## 10. Verdict

**`BLOCKED`** — Step 01 cannot PASS for frontend–backend integration.

Auth (sign-in/sign-up/Google/session) is genuinely wired; every other domain is mock data with a complete-but-unconsumed backend behind it.
The blockers are structural (no API layer, demo commerce, unconfigured payments, incomplete password reset, ungated admin segments),
not cosmetic. Per instructions, no fixes were implemented and Step 02 was not started.
