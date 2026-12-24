# Frontend → Backend Integration Map — Fresh Fly

**Date:** 2026-12-22 · Companion to `FRONTEND_AUDIT_REPORT.md`. Endpoint spellings below are taken verbatim from `TODO(phase-2)` comments in the client code unless marked *(proposed)*. **No endpoint is implemented yet** (client has zero `fetch()` calls; server is auth-config scaffold only).

> ⚠️ **Base-path decision required first:** existing `docs/API_DOCUMENTATION.md` proposes `/api/v1`, client TODO comments use `/api/…`, and Better Auth expects `/api/auth` on the server origin. Pick one convention (recommendation: `/api/auth/*` for Better Auth, `/api/v1/*` for domain APIs) and update the client TODO comments to match. Nothing below depends on the choice except the prefix.

## Status legend
**Real** = talks to a (future) server today · **Simulated** = local mock with demo feedback · **None** = UI exists, no interaction behind it

## 1. Authentication (all three roles)

| Frontend feature | Status | Client evidence | Required backend |
|---|---|---|---|
| Email sign-in | **Real** (Better Auth) | `LoginForm.tsx:64` `signIn.email({email,password,rememberMe})` | Better Auth email+password; session cookie |
| Email registration | **Real, role dropped** | `RegisterForm.tsx:82-87` sends `{name,email,password,image}` only | Accept + store role server-side; decide who may self-register as Store Manager (recommendation: customer self-signup; managers provisioned by admin) |
| Google sign-in | **Real call, no provider** | `useGoogleAuth.ts:20-24`; surfaces "Google sign-in unavailable" | Configure Google provider + client/secret (server env) |
| Password reset request | **Real call, dead landing** | `ForgotPasswordForm.tsx:47-50` → `${origin}/reset-password` | Reset-token email sending **and** a new frontend `/reset-password` page (missing today) |
| Session (`useSession`) | **Real** | Navbar, shells, Checkout, Profile, Dashboard, Support | Session endpoint; expose user **role** on session (not read anywhere today) |
| Sign-out | **Real** | Navbar, CustomerSidebar, both shells, settings pages | Session invalidation |
| Role-based routing | **None** | Login always → `/` or `callbackUrl` (nothing generates `callbackUrl`; `?reason=expired` banner exists but nothing redirects to it) | Return role at login; client redirects admin→`/admin`, manager→`/store-manager`, customer→`/dashboard`; **server middleware/layout guards for all protected segments** |
| Route protection | **None** | No middleware; shells render unconditionally with mock identity fallbacks | Server-side guards (primary) + client guard for UX |

## 2. Catalogue, search & product detail

| Feature | Status | Client evidence | Required backend |
|---|---|---|---|
| Product list + search/filter/sort | Simulated | `ShopPage.tsx` filters `PRODUCTS` (11 items, `shop-data.ts:23-36`) locally; filters already URL-synced: `q, category, sort, min, max, stores, sale` | `GET /api/products?q&category&sort&min&max&stores&sale&page&limit` server-side; response shape = current `ShopFilters`/`Product` fields |
| Categories | Simulated | `CATEGORIES` in `shop-data.ts`; home marquee links to `/shop?category=…` | `GET /api/categories` (+ admin CRUD, §6) |
| Product detail | Simulated | `app/shop/[id]/page.tsx` + `product/data.ts` mock copy/reviews/nutrition | `GET /api/products/:id` incl. reviews summary, nutrition, store info |
| Delivery coverage check | **None** (dead button) | `DeliveryStoreCards.tsx:55` | `GET /api/delivery/coverage?address=` |
| Product reviews | **None** (dead button) | `ProductTabs.tsx:183` | `POST /api/products/:id/reviews` (auth required), `GET` list |
| Product images | Simulated (hotlinks) | Unsplash URLs via `img()`/`pimg()` helpers | Image upload + storage (server), replace hotlinks; add `remotePatterns` or serve from own CDN |

## 3. Cart & wishlist

| Feature | Status | Client evidence | Required backend |
|---|---|---|---|
| Cart (add/set qty/remove/clear) | Simulated | `cart-provider.tsx` → `localStorage freshfly-cart`; counts drive Navbar badge | `GET/POST/PATCH/DELETE /api/cart` *(proposed)*, **user-scoped**, server-priced; guest-cart merge on login (proposed) |
| Wishlist toggle/list | Simulated | `freshfly-wishlist`; seeded mock IDs (`customer-data.ts:425`) | `GET /api/wishlist`, `POST/DELETE /api/wishlist/:productId` *(proposed)* |
| Totals (subtotal, delivery fee, coupon `FRESH10`, grand total) | Simulated client-side | `customer-data.ts:15,32-49` | Server computes all money; coupon validation endpoint or field on order create *(proposed)* |

## 4. Checkout, orders & SSLCommerz

| Feature | Status | Client evidence | Required backend |
|---|---|---|---|
| Checkout form + saved address | Simulated | `CheckoutPage.tsx:90-104`; saved address is hard-coded mock | Addresses on user profile (§5); checkout consumes them |
| Order placement | Simulated | `placeOrder()` invents `#FF-<random>` + `SSLCZ-<random>`, clears cart pre-payment | `POST /api/orders` — server recomputes totals, reserves stock, creates order in `pending_payment` |
| SSLCommerz redirect | Simulated (900 ms timer) | `CheckoutPage.tsx:130-132` | `POST /api/payments/sslcommerz/init` *(proposed)* → returns gateway URL; store `tran_id` server-side |
| Payment success/failure return | Simulated (2.6 s timer; trusts `?status=`) | `OrderConfirmationPage.tsx:41-49,80-83` | Gateway return + **IPN validation server-side** (`val_id` verify); confirmation page must fetch order status, never trust query params |
| COD orders | Simulated (`?status=success&method=cod`) | `CheckoutPage.tsx:134` | Same order endpoint with `paymentMethod=cod`; status flow differs (pay on delivery) |
| Payment retry (customer) | Simulated (toast only) | `CustomerOrdersPage.tsx:185`, `OrderDetailsPage.tsx:84` | Re-init payment for unpaid orders |
| Order list/detail (customer) | Simulated | `CUSTOMER_ORDERS` (`customer-data.ts:174`) | `GET /api/orders`, `GET /api/orders/:id` (owner-only) |
| Order cancel (customer) | Simulated (toast only) | `CustomerOrdersPage.tsx:204` | `POST /api/orders/:id/cancel` *(proposed)* with state/ownership rules |
| Invoice print | Real (browser print) | `OrderDetailsPage.tsx` | None (keep); optionally PDF endpoint later |

## 5. Customer profile & dashboard

| Feature | Status | Required backend |
|---|---|---|
| Dashboard (recent orders, stats) | Simulated (`CustomerDashboardPage`) | Aggregated from orders/wishlist endpoints above |
| Profile edit (name/phone/avatar) | Simulated (`ProfilePage.tsx:108-126`; prefilled mock "Alex Morgan") | `PATCH /api/users/me` (comment at `ProfilePage.tsx:8`) + avatar upload |
| Address book CRUD | Simulated (local state) | `GET/POST/PATCH/DELETE /api/users/me/addresses` *(proposed)* |
| Change password | Simulated (toast admits demo) | `POST /api/users/me/password` — via Better Auth change-password |
| Delete account | Simulated (demo toast) | Server endpoint with re-auth + order-retention policy *(proposed)* |
| Notification/settings toggles | Simulated | Persist prefs on user (`PATCH /api/users/me` fields) — **no notification centre UI exists**; settings are preferences only |

## 6. Admin (`/admin/**`, 10 screens — all simulated, all badged "Demo")

| Screen | Mock source | Required backend |
|---|---|---|
| Overview / Analytics | `admin-data/overview.ts` | `GET /api/admin/overview`, `GET /api/admin/analytics?range=` — aggregates (sales, orders, users, stores) |
| Users & Customers | `people.ts` | `GET/PATCH /api/admin/customers` (status/role changes; **server-enforced** admin rights) |
| Store Managers | `people.ts` | `GET/PATCH /api/admin/store-managers` (approve/suspend, assign store) |
| Stores | `stores.ts` | `GET/PATCH /api/admin/stores` (verify/suspend) |
| Products | `catalogue.ts` | `GET/PATCH /api/admin/products` (moderation across stores) |
| Categories | — (no admin category screen; categories only in shop-data) | `POST/PATCH/DELETE /api/admin/categories` *(proposed — decide if admin UI is added or categories are seed-managed)* |
| Orders | `orders.ts` | `GET /api/admin/orders` (payment status from server ledger only) |
| Transactions | `transactions.ts` | `GET /api/admin/transactions`; refund action *(proposed `POST /api/admin/transactions/:id/refund`)* driven by SSLCommerz refund API |
| Help & Support | `support.ts` | `GET/PATCH /api/admin/support-tickets` (reply/assign/status) |
| Settings | `settings.ts` | `PATCH /api/admin/settings`; profile/password via Better Auth; photo upload |
| CSV/export buttons (all admin screens) | Simulated ("preview") | Server-generated exports or client CSV of fetched rows (manager sales already does client CSV from mock — reuse pattern) |

## 7. Store Manager (`/store-manager/**`, 9 screens — all simulated)

| Screen | Required backend |
|---|---|
| Overview / Sales (+ real client-side CSV export of mock data) | `GET /api/store-manager/overview`, `GET /api/store-manager/transactions` — **ownership-scoped to manager's store** |
| My Store (profile, hours, availability, logo) | `PUT /api/store/profile` (per `MyStorePage.tsx:26` TODO); map pin needs a maps provider decision |
| Products & Inventory (bulk ops, stock) | `GET/PATCH /api/store-manager/products`, stock adjust *(proposed)*; server re-validates price/stock |
| Add / Edit Product (+ image preview) | `POST /api/store/products` *(note: singular "store" in code comment — normalise)*, `PATCH /api/store-manager/products/:id`; image upload endpoint |
| Orders + Order fulfilment detail | `PATCH /api/store-manager/orders`, `PATCH /api/store-manager/orders/:id` (status state machine, §BACKEND_FEATURE_REQUIREMENTS) |
| Help & Support | `GET/POST /api/store-manager/support-tickets` |
| Account settings | Profile/password/prefs via Better Auth + `PATCH /api/users/me`; session list/revoke (currently demo buttons) |

## 8. AI assistant, meal planner, recommendations

| Feature | Status | Required backend |
|---|---|---|
| AI shopping assistant chat | Simulated keyword matcher (`ai-data.ts:133-168`) | `POST /api/ai/ask` — **server proxies Gemini** (keys never client-side), catalogue-grounded context, rate/cost limits |
| Meal planner + shopping lists | Simulated local state | Persist plans/lists per user: `GET/POST/PATCH/DELETE /api/meal-plans`, `/api/shopping-lists` *(proposed)*; generation may reuse AI endpoint |
| Recommendations & comparison | Simulated (manual state-preview tabs force loading/empty/error states) | `GET /api/recommendations` *(proposed)* — rules/AI-backed; comparison data comes from product detail |

## 9. Support, contact, newsletter, misc

| Feature | Status | Required backend |
|---|---|---|
| Support ticket create (+attachment) | Simulated (timer, fake `#SUP-…` ref, attachment dropped) | `POST /api/support/requests` + attachment upload; ticket appears in admin help queue |
| Contact form | Simulated (900 ms timer) | `POST /api/contact` (store and/or email) |
| Home newsletter | Simulated (local thanks message) | `POST /api/newsletter` *(proposed)* — store subscriber, double-opt-in optional |
| Promo popup | Real (sessionStorage dismissal) | Optional campaign config endpoint *(proposed)*; dismissal stays client-side |
| Manager sales CSV export | Real client Blob from mock rows | Keep pattern; feed from §7 transactions endpoint |

## 10. Cross-cutting integration notes

- **Auth transport:** Better Auth cookies via `NEXT_PUBLIC_API_BASE_URL`; all domain APIs must require the same session and enforce role + ownership server-side (client role claims are never trusted — and today the client doesn't even send a role).
- **Response envelope:** align with existing `docs/API_DOCUMENTATION.md` proposal (`{success, data, message?}` / `{success:false, error:{code,message}}`, list `meta`) — decide before writing client fetch layer.
- **Client data layer to build:** a small typed API client (none exists); replace `src/lib/*-data.ts` mock modules screen by screen; keep loading/empty/error components (already built) as the fetch states.
- **IDs:** mock IDs (`FF-2026-1042`, `FF-STR-001`, product slugs) are display strings — backend IDs must map cleanly into `generateStaticParams` routes or those become dynamic.
- **Money:** all pricing/totals/coupons move server-side (`customer-data.ts` logic is a spec, not an authority).

**Recommended next step:** see `BACKEND_FEATURE_REQUIREMENTS.md` §9 sequence — auth + roles + guards first, because every other endpoint's authorization depends on it.
