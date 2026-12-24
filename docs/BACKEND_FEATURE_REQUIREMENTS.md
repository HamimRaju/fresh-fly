# Backend Feature Requirements — Fresh Fly

**Date:** 2026-12-22 · Derived from inspecting the completed frontend (see `FRONTEND_AUDIT_REPORT.md`). This document states **requirements** (what the backend must provide for the existing UI to function), not schema designs — MongoDB schemas are a later step by instruction.

---

## 1. Authentication & authorization (foundation — build first)

| # | Requirement | Notes from frontend |
|---|---|---|
| 1.1 | Email + password auth (Better Auth), session cookies | Client already wired: `signIn.email`, `signUp.email`, `requestPasswordReset`, `signIn.social(google)`, `signOut`, `useSession` |
| 1.2 | Google OAuth provider configured server-side | Client call exists; server currently has no provider |
| 1.3 | Password-reset **email sending** + token flow | Client redirects to `/reset-password` (page must be added on frontend) |
| 1.4 | Roles: `customer`, `store_manager`, `admin` stored server-side, exposed on session | Registration role picker exists but is **not sent** today — decide: customers self-register; store managers created/approved by admin; admins seeded only |
| 1.5 | Server-side guards: `/admin/**` → admin, `/store-manager/**` → store_manager + store ownership, customer pages → authenticated customer | No guards exist anywhere today; shells fall back to mock identities |
| 1.6 | Role-based post-login routing | Today login always lands on `/`; admin→`/admin`, manager→`/store-manager`, customer→`/dashboard` |
| 1.7 | Session management: list/revoke other sessions (manager settings UI exists, demo-only) | Via Better Auth session APIs |
| 1.8 | Rate limiting on auth endpoints; password policy | Enforced server-side (client validation is UX only) |

## 2. Users & profiles

- `GET/PATCH /api/users/me` — name, phone (BD format validated client-side today; re-validate server-side), avatar (image upload).
- Address book CRUD (`/api/users/me/addresses` *(proposed path)*): label, street, apartment, area, postal code — fields mirror checkout/profile forms; one address reusable as checkout default.
- `POST /api/users/me/password` via Better Auth change-password (requires current password).
- Account deletion with re-authentication; define retention for past orders (anonymise vs block while orders active) — **product decision needed**.
- Notification/settings preferences persisted (toggles exist in profile/admin/manager settings). **No notification centre UI exists** — if notifications are wanted later (order updates), that's new frontend work, not backend-only.

## 3. Stores & categories

- Store profile CRUD for its manager: name, description, logo, cover, address/area, opening hours, availability toggle, geo/map pin (map provider undecided — geocoding or manual lat/lng).
- Admin: list stores, verify/suspend/activate, assign/replace store manager.
- Categories: name, slug, image, sort order, active flag. **No admin category UI exists** — either seed-manage or add a small admin screen (frontend decision).
- Delivery coverage by area (`GET /api/delivery/coverage`) — powers the dead "Check Availability" button; define coverage zones/areas data.

## 4. Products, catalogue & inventory

- Product fields the UI already consumes: name, slug, unit, price, compare-at/discount price, store, category, image(s), stock quantity, in-stock derivation, rating/review count, description, nutrition (detail page), badges (sale/new).
- `GET /api/products` with filters **exactly as the shop URL encodes them**: `q` (search), `category`, `sort` (`recommended|price-asc|price-desc|newest|discount`), `min`, `max`, `stores` (comma list), `sale=1`, plus pagination (`page/limit/total` meta) — shop pagination UI is currently disabled single-page and must be wired when real paging lands.
- `GET /api/products/:id` incl. detail extras + related products.
- Store-manager CRUD: `POST /api/store/products` *(normalise path)*, `PATCH /api/store-manager/products/:id`, bulk price/stock/status ops, delete/deactivate. **Ownership: manager may only touch own store's products; server re-validates price/stock.**
- Admin moderation: list all products, patch status/visibility across stores.
- Inventory: stock decremented on order placement, restored on cancel/failure; low/out-of-stock states already rendered in UI (wishlist, cards).
- Image upload endpoint + storage (replace Unsplash hotlinks — current catalogue imagery is remote placeholders).
- Reviews: `POST /api/products/:id/reviews` (verified purchasers only, recommended), `GET` list with rating aggregate — button exists, backend + wiring both missing.

## 5. Cart & wishlist

- User-scoped server cart: add/set-quantity/remove/clear; line prices resolved server-side at retrieval (client catalogue pricing must be discarded).
- Guest cart merge on login (decide: merge quantities vs keep guest cart local until first add).
- Wishlist: `GET`, add/remove; out-of-stock items remain listed with disabled add (UI already handles).
- Coupons: server-side validation/redemption (UI/spec: `FRESH10` = 10% off subtotal in `customer-data.ts:15` — treat as a seed example, define real coupon rules); delivery fee rules (UI spec: flat 40/90 by method — confirm actual rates/zones).

## 6. Orders

- `POST /api/orders` from cart: server recomputes subtotal/fees/discounts, checks stock, snapshots items/prices/address, assigns public order number (UI format `#FF-…`), initial status depends on payment method (COD → confirmed path; SSLCommerz → pending payment).
- `GET /api/orders` (customer, own only), `GET /api/orders/:id` (owner or staff).
- Customer cancel with state rules (only before fulfilment), payment retry re-init for unpaid SSLCommerz orders.
- Manager fulfilment: list own-store orders, `PATCH` status through a **canonical state machine the backend must define** (mock UI uses free-form display strings across `customer-data.ts`/`manager-data.ts`/`admin-data/orders.ts` — unify into one enum and align UI labels at integration time). Multi-store orders: split fulfilment per store *(decision needed — UI order pages are single-store shaped)*.
- Admin: all orders, payment status read from payment ledger only.
- Order confirmation page must read status from `GET /api/orders/:id` — **never from query params** (current `?status=` trust is a security hole to close during integration).

## 7. Payments — SSLCommerz

- Server-side init: create payment session for an order, return gateway URL (client redirects). Store `tran_id` ↔ order mapping.
- Return handler + **IPN webhook**: validate `val_id` (server-to-server validation API), IPN idempotency (duplicate-callback protection), update order payment state exactly once.
- COD: no gateway; order proceeds, payment marked on delivery by manager/admin action.
- Ledger: every transaction recorded (admin transactions screen + manager sales consume it): amount, method, gateway status, refunds.
- Refunds: admin-initiated via SSLCommerz refund API + status sync (admin UI has a placeholder "Refund Pending" action).
- Secrets (store id/password, callback URLs) server-env only — client currently has no gateway references, keep it that way.

## 8. Admin & store-manager operations

- **Admin:** overview/analytics aggregates (revenue, orders, customers, stores, managers — date-range **proposed**); customer/manager/store/product moderation (`PATCH` status/role/visibility); transactions; support-ticket queue (reply/assign/status); platform settings; exports (CSV generation server-side or of fetched data — manager sales already proves client-side CSV works). `DemoBadge` labels come off at wiring time.
- **Store manager:** own-store overview/sales, store profile, product+inventory CRUD, order fulfilment, support tickets (own), account settings + session management.
- **Authorization invariant for §8:** every admin endpoint requires admin role; every manager endpoint requires manager role **and** store ownership on the resource — enforced per-request server-side, never from client claims.

## 9. Support, contact, newsletter, AI & recommendations

- Support tickets: `POST /api/support/requests` (+ attachment upload, size/type limits), user-visible reference number (UI fabricates `#SUP-…` today), admin/manager queues per §8.
- Contact messages: `POST /api/contact` (persist + notify ops inbox).
- Newsletter subscribe: `POST /api/newsletter` *(proposed)* with duplicate handling.
- AI assistant: `POST /api/ai/ask` — Gemini proxied **server-side only**, catalogue-grounded context (products/stores), structured suggestions the UI already renders (product cards, shopping list, alternatives, meal suggestions), rate-limit + cost guard, graceful degradation to the UI's existing error/empty states.
- Meal plans & shopping lists: per-user CRUD *(proposed paths)*; "add list to cart" writes through server cart (§5). Generation is hard-coded demo today.
- Recommendations: `GET /api/recommendations` *(proposed)* — at minimum catalogue/rules based (bestsellers, same-category, bought-together data already mocked in `ai-data.ts`); comparison panel consumes product detail fields.

## 10. Cross-cutting requirements

- **API style:** settle envelope + base path (§Integration Map header) before client fetch layer; consistent error codes; server validation (zod) on all input; pagination meta on lists.
- **File uploads:** product images, store logo/cover, avatars, support attachments — one storage strategy (local/S3-compatible), type/size limits, served URLs replace Unsplash hotlinks.
- **Security:** auth rate-limiting, ownership checks on every resource access, no secrets in responses/logs, CORS locked to the client origin, secure/httpOnly session cookies.
- **Frontend fixes that must accompany backend work** (not backend tasks, listed so they aren't lost): `/reset-password` page; role sending/routing + guards; remove query-param trust on confirmation; wire shop pagination; replace `localStorage` cart keys with server sync (incl. sign-out scoping); collapse the ≥5 mock data modules into the API client; add tests + ESLint (currently oxlint only).
- **Out of scope for first backend pass** (no UI exists): push/email notification centre, category admin UI, multi-store split-order UX, map provider integration, native apps.

## 11. Recommended implementation sequence

1. **Auth foundation** — Better Auth server endpoints, Google provider, reset email, roles on session, middleware guards, post-login routing (unblocks everything; fixes critical issues 1–3 in the audit).
2. **Catalogue** — categories, stores, products + image storage; wire shop/detail (replaces 3 of the mock modules).
3. **Cart & wishlist** — server cart, user scoping, server pricing/coupons.
4. **Orders + SSLCommerz** — order placement, gateway init/return/IPN, ledger, confirmation by fetched status; COD path.
5. **Customer account** — profile/addresses/password, order list/actions.
6. **Store-manager back office** — store profile, product/inventory CRUD, fulfilment, sales.
7. **Admin back office** — moderation, analytics, transactions/refunds, settings, exports.
8. **Support/contact/newsletter**, then **AI assistant + meal planner + recommendations**.

Each step should land with the matching frontend wiring (replacing that screen's mock module) and tests — the server scaffold (`FreshFly-server/`) currently contains only config/env/auth setup, consistent with starting at step 1.
