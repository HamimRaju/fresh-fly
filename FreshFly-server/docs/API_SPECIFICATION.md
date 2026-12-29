# FreshFly — API Specification (Step 01 Planning)

**Status:** Contract of record. Implemented so far: Better Auth `/api/auth/*` + customer account APIs (Phases 1 and 5); catalogue APIs (Phase 2); cart, wishlist, coupons (Phase 3); orders and SSLCommerz/IPN (Phase 4); store-manager dashboard/product/inventory/fulfilment/reports (Phase 6); admin dashboard, management, moderation, reports and audit APIs (Phase 7); support tickets and a strictly grounded AI support assistant (Phase 8). Phase reports hold verification evidence and environment limitations. Spellings are normalised from `TODO(phase-2)` comments in the client + `docs/FRONTEND_BACKEND_INTEGRATION_MAP.md`; where they conflicted, the decision is recorded in §9.

## 1. Conventions (apply to every endpoint)

- **Base:** domain APIs under `/api/v1`; `/api/auth/*` is Better Auth's (do not proxy/rename).
- **Service root:** public `GET /` returns Fresh Fly API service/version information and the `/health` path; it does not probe the database.
- **Envelope:** success `{ success: true, data, message? }`; list adding `meta: { page, limit, total, totalPages }`; error `{ success: false, error: { code, message } }`. (Matches existing `/health`.)
- **Auth:** session cookie (`credentials: include`). Roles: `public` / `customer` / `store_manager` / `admin`. Ownership always additionally enforced in the service.
- **Validation:** zod on body/query/params server-side for every endpoint; unknown fields rejected/striped by schema policy per route. Money in/out of the API: **poisha integers** with `currency: "BDT"` (D2) — the frontend formats for display.
- **Errors (codes):** `VALIDATION_ERROR(400)`, `UNAUTHENTICATED(401)`, `FORBIDDEN(403)`, `NOT_FOUND(404)`, `CONFLICT(409)` (state/stock/duplicate), `RATE_LIMITED(429)`, `INTERNAL(500)`. Messages are safe, generic; details only in server logs.
- **Idempotency:** order placement requires an idempotency key; payment initiation reuses the order's single active attempt. Provider notifications are idempotent by `tran_id` + guarded status transition.
- **Pagination defaults:** `page=1, limit=20` (max 100) unless a route says otherwise.

## 2. Auth (Better Auth — mounted at `/api/auth/*`, not re-specified here)

Email/password sign-in/up, Google social sign-in, `requestPasswordReset` (mail → client `/reset-password?token=…`), `resetPassword`, sign-out, session get/list/revoke. FreshFly adds only: role field on user/session (server-set, §AUTH doc), post-login role routing data, Google provider, mail sender. *(Full behaviour = Better Auth's; do not hand-roll.)*

## 3. Users, profile, addresses

| Endpoint | Method | Purpose | Auth | Validation highlights |
|---|---|---|---|---|
| `/users/me` | GET | Own profile + role/storeId (read-only echo) | customer+ | — |
| `/users/me` | PATCH | Name, phone (BD format), avatar (upload ref) | customer+ | Role/storeId in body **ignored/rejected** |
| `/users/me/password` | POST | Change password (Better Auth, current password required) | customer+ | New-password policy server-side |
| `/users/me` | DELETE | Delete account (re-auth required) | customer+ | Retention policy D7 |
| `/users/me/addresses` | GET/POST | List / add address | customer (own) | Label, street, apartment, area, city, postal — mirrors checkout/profile forms; max count rule |
| `/users/me/addresses/:id` | PATCH/DELETE | Edit / remove; one may be `isDefault` | customer (own) | Ownership of address checked |
| `/users/me/addresses/:id/default` | POST | Make this address the single default | customer (own) | Ownership checked; implemented in Phase 5 |
| `/users/me/overview` | GET | Counts/totals: addresses, cart, wishlist, orders | customer | Phase 5; aggregates only, no foreign data |
| `/orders/:id/reorder` | POST | Copy a past order's lines into the cart at current price/stock | customer (own) | Phase 5; places no order; returns `conflicts` for unavailable/capped lines |
| `/admin/users` | GET | Search/filter users, paged | admin | Whitelisted DTO; no auth secrets |
| `/admin/users/:id` | GET/PATCH | Detail; update role/status | admin | Strict body; cannot change self or suspend/demote the last active admin; suspension revokes sessions |

## 4. Stores & categories

| Endpoint | Method | Purpose | Auth | Notes |
|---|---|---|---|---|
| `/stores` | GET | Public store list (shop filters) | public | `?q&area` |
| `/store-manager/store` | GET/PUT | Own store profile (name, desc, logo/cover, address, hours, open toggle, geo) | store_manager (own) | Map pin: lat/lng fields; provider undecided (D-open) |
| `/admin/stores` | GET/POST | List/create stores | admin | New stores start pending |
| `/admin/stores/:id` | PATCH | Update store profile, approve/reject, activate/deactivate, assign/unassign manager | admin | Transitions: pending→verified/rejected/suspended; rejected→pending; verified↔suspended. Manager is single-store scoped and assigned server-side |
| `/categories` | GET | Public categories (active, sorted) | public | Matches shop category pills |
| `/admin/categories` | POST/PATCH/DELETE | Category CRUD | admin | Slug unique; UI may stay seed-managed in pass 1 (D8) |
| `/delivery/coverage` | GET `?address=` | Coverage check (powers dead "Check Availability" button) | public | Zones/areas data — rule defined in business doc |

## 5. Products, catalogue, inventory, reviews

| Endpoint | Method | Purpose | Auth | Notes |
|---|---|---|---|---|
| `/products` | GET | Catalogue query | public | Params exactly as shop URL: `q, category, sort=recommended\|price-asc\|price-desc\|newest\|discount, min, max, stores=csv, sale=1, page, limit` + `meta`. Only active/visible products. |
| `/products/:id` | GET | Detail (+nutrition, store, review summary, related ids) | public | `:id` accepts slug or public id; unknown → 404 (client already 404s) |
| `/store-manager/products` | GET | Own products + stock | store_manager | Paged; `q`, `category` (slug/id), `status`; scoped to own store |
| `/store-manager/products` | POST | Create product (+image upload ref) | store_manager | Server sets `storeId`; validates integer poisha price, initial stock, SKU and other fields |
| `/store-manager/products/:id` | GET | Own product detail | store_manager (own) | Cross-store and unknown ids → 404 |
| `/store-manager/products/:id` | PATCH/DELETE | Edit, activate/deactivate, or archive own product | store_manager (own) | Ownership checked in service; `stockQty` cannot be patched |
| `/store-manager/products/bulk` | PATCH | Bulk price/status (own store only) | store_manager | Prevalidated and committed in one transaction; inventory is adjusted only through the audited inventory API |
| `/store-manager/inventory` | GET | Paged inventory | store_manager | `q`, `category`, `status`, `lowStock`; low-stock threshold = 5 available units |
| `/store-manager/inventory/:productId/adjustments` | POST | Atomic stock delta `{delta,reason}` | store_manager (own) | Cannot reduce below reserved quantity; audit record is written in the same transaction |
| `/store-manager/inventory/:productId/adjustments` | GET | Paged adjustment audit history | store_manager (own) | Actor/store/product/previous/new quantity/reason/timestamp |
| `/admin/products` | GET/PATCH | Cross-store moderation (visibility/status) | admin | — |
| `/products/:id/reviews` | GET | Review list + aggregates | public | Paged |
| `/products/:id/reviews` | POST | Create review | customer | **Verified-purchaser rule**; one per user+product → 409 |
| `/admin/reviews` | GET | Cross-catalogue review moderation queue | admin | Paged rating/product/user filters |
| `/admin/reviews/:id` | DELETE | Remove a moderated review | admin | Recomputes product aggregates transactionally |

## 6. Cart, wishlist, coupons

| Endpoint | Method | Purpose | Auth | Notes |
|---|---|---|---|---|
| `/cart` | GET | Own cart with **server-resolved** line prices/totals | customer | Guest cart: local-only until login; merge-on-login rule in business doc |
| `/cart/items` | POST | Add item `{productId, quantity}` | customer | Stock-capped; out-of-stock → 409 |
| `/cart/items/:productId` | PATCH/DELETE | Set quantity / remove | customer (own) | `quantity=0` removes |
| `/cart` | DELETE | Clear cart | customer | Only on confirmed order placement automatically — never on mock/demo flows |
| `/wishlist` | GET | Own wishlist (out-of-stock items retained, add disabled client-side) | customer | — |
| `/wishlist/:productId` | POST/DELETE | Add / remove | customer | Idempotent add |
| `/coupons/validate` | POST `{code}` | Validate against current cart subtotal | customer | Returns discount (poisha); redemption recorded on order, not here |
| `/cart/coupon` | POST/DELETE `{code}` | Apply/remove coupon on cart (code only stored; discount recomputed per read) | customer | Apply never consumes a use |
| `/cart/merge` | POST `{items:[{productId,quantity}]}` | Guest-cart merge on login: sums, caps at availability, reports conflicts | customer | Business §3 rule |
| `/admin/coupons` | GET/POST/PATCH/DELETE | Coupon management | admin | Service-level admin check; sensitive writes are audited; delete 409 once redeemed |

## 7. Orders & payments (SSLCommerz)

| Endpoint | Method | Purpose | Auth | Notes |
|---|---|---|---|---|
| `/orders` | POST | Place order from cart, optionally with allowlisted sample lines | customer | Server recomputes totals/fees/coupon, stock-checks + reserves genuine items, snapshots prices/address, assigns `#FF-…` public number. Body: `{addressId\|address, deliveryMethod, paymentMethod: 'cod'\|'sslcommerz', couponCode?, idempotencyKey, demoItems?: [{productId,quantity}]}`. Demo items are priced from a server allowlist, require SSLCommerz sandbox mode, and never create Product documents or touch genuine inventory. Client prices/status/totals are rejected. |
| `/orders` | GET | Own orders (filter by status, paged) | customer | Own only |
| `/orders/:id` | GET | Own order detail (status fetched — never from query params) | customer (own) | Confirmation page consumes this; manager detail is under `/store-manager/orders/:id` |
| `/orders/:id/cancel` | POST | Customer cancel | customer (own) | State rules (pre-fulfilment only); releases stock/refunds per rules |
| `/payments/initiate` | POST `{orderId}` | Start SSLCommerz session | customer (own, unpaid ssl order) | Returns gateway redirect URL; stores `tran_id↔order` |
| `/payments/retry/:orderId` | POST | Re-initiate for unpaid order | customer (own) | New session, same order |
| `/payments/orders/:orderId/status` | GET | Own order's current verified payment status | customer (own) | Rate-limited; returns safe latest-attempt summary |
| `/payments/orders/:orderId` | GET | Own payment-attempt history | customer (own) | Rate-limited; excludes gateway session URL and validation/card references |
| `/payments/success` | POST/GET | SSLCommerz success return | public (gateway) | Success POST is settled only after validation API match; browser return alone is never proof |
| `/payments/fail` | POST/GET | SSLCommerz failure return | public (gateway) | Unsigned return is display-only; signed, matching provider data may mark attempt failed |
| `/payments/cancel` | POST/GET | SSLCommerz cancellation return | public (gateway) | Unsigned return is display-only; signed, matching provider data may mark attempt cancelled |
| `/payments/ipn` | POST | SSLCommerz IPN webhook | gateway (signature + validation API) | Idempotent; exact transaction/amount/currency match; settles order and reserved stock atomically |
| `/payments/return` | POST/GET | Legacy read-only callback redirect | public (gateway) | Kept for previously configured URLs; current sessions use distinct callback URLs |
| `/admin/orders` | GET | Cross-store order list (status/payment/date filters) | admin | Server snapshots; max 366-day optional date range |
| `/admin/orders/:id` | GET | Cross-store order detail + safe payment-attempt summary | admin | Omits gateway URL, validation id and bank/card references |
| `/admin/orders/:id/status` | PATCH `{status}` | Guarded canonical status transition | admin | SSLCommerz payment must already be server-verified; paid orders cannot be cancelled without a verified refund flow; cross-store groups must be aligned for global fulfilment |
| `/admin/payments` | GET | Read-only cross-platform payment attempts | admin | Poisha; no mutation or refund endpoint in this phase |
| `/store-manager/dashboard` | GET | Own-store metrics | store_manager | Product counts, fulfilment status counts, Dhaka-day orders and recognized revenue |
| `/store-manager/orders` | GET | Orders containing own-store groups | store_manager | Paged; optional `status`/`q`; own group only |
| `/store-manager/orders/:id` | GET | Store-level order detail | store_manager (own group) | Only own-store item/group data and fulfillment address; other store group/items hidden |
| `/store-manager/orders/:id/fulfilment` | PATCH `{status}` | Advance own group | store_manager (own group) | Sequential `processing → out_for_delivery → delivered`; payment fields are not writable |
| `/store-manager/reports` , `/store-manager/sales` | GET `?from=YYYY-MM-DD&to=YYYY-MM-DD` | Own-store bounded report | store_manager | Inclusive Bangladesh business dates, max 366 days; gross merchandise order value is separate from recognized revenue |
| `/store-manager/transactions` | GET `?from&to&page&limit` | Read-only payment attempts for own-store orders | store_manager | Paged, bounded, no gateway/card identifiers or full multi-store payment amounts |

## 8. Support, contact, newsletter, AI

| Endpoint | Method | Purpose | Auth | Notes |
|---|---|---|---|---|
| `/support/tickets` | POST | Create ticket with first message | customer | Server issues `#SUP-…`; optional order/product linkage is resolved against customer's own order |
| `/support/tickets` | GET | Own tickets or staff queue | customer / store_manager / admin | Customer own only; manager's persisted assigned store only; admin all |
| `/support/tickets/:id` | GET | Ticket details | scoped | Foreign customer/store ticket → 404 |
| `/support/tickets/:id/history` | GET | Paged append-only replies and status/priority/assignment events | scoped | Actor ids are not exposed |
| `/support/tickets/:id/replies` | POST `{message}` | Add a customer or support reply | scoped | Customer reply reopens resolved/closed tickets; manager must be in-scope and assigned/unassigned |
| `/support/tickets/:id/status` | PATCH `{status}` | Change status | admin / owning store manager | Strict state transitions; manager cannot close tickets |
| `/support/tickets/:id` | PATCH `{status?,priority?}` | Admin status/priority moderation | admin | Audited |
| `/support/tickets/:id/assignment` | PATCH `{assigneeId|null}` | Assign/unassign owning store manager | admin | Active manager must be assigned to ticket's store; audited |
| `/support/tickets/:id/claim` | POST | Self-claim an unassigned store ticket | store_manager | Persisted store ownership checked; cross-store → 404 |
| `/contact` | POST | Contact message | public | Proposed only; not implemented |
| `/newsletter` | POST `{email}` | Subscribe | public | Proposed only; not implemented |
| `/ai/ask` | POST `{messages,orderId?}` | Grounded support answer or human-support escalation | customer | Gemini topic selector; reply content is composed only from verified catalogue, configured delivery, caller-owned order, or fixed policy facts; 10 requests/user/UTC day + IP rate limit; no write tools |
| `/ai/meal-plans` | GET/POST/PATCH/DELETE | Persisted meal plans | customer (own) | Proposed only; not implemented |
| `/ai/shopping-lists` | GET/POST/PATCH/DELETE | Shopping lists; "add to cart" writes via cart module | customer (own) | Proposed only; not implemented |
| `/recommendations` | GET `?productId&category` | Rule/AI-backed recommendations | customer+ (public-safe variant TBD) | Proposed only; not implemented |

## 9. Normalisations & decisions recorded here

1. Base path split `/api/auth/*` (Better Auth) vs `/api/v1/*` (domain) — resolves the `/api` vs `/api/v1` ambiguity.
2. Client TODO spellings (`/api/store/products`, `/api/payments/sslcommerz/init`) normalised to the table above (`/store-manager/products`, `/payments/initiate`).
3. Shop filter params are the *existing URL params* — the API must accept them verbatim so URL-synced client state carries over unchanged.
4. No endpoint trusts client price, role, ownership, payment status or `?status=` — every such field in a request body is ignored or 400s by schema.

## 10. Admin dashboard and platform controls (Phase 7)

All paths are under `/api/v1`; all `/admin/*` paths require an authenticated active admin at the route and persisted-service layers. List endpoints use the standard page/limit envelope. Sensitive writes are appended to `/admin/audit-logs`.

| Method & path | Purpose / safety |
|---|---|
| `GET /admin/dashboard` | User/store/product/order counts, recognized revenue in integer poisha, and pending store/product/order/payment-risk tasks |
| `GET /admin/reports/{sales\|revenue\|orders\|users\|stores\|products}?from=YYYY-MM-DD&to=YYYY-MM-DD` | Inclusive `Asia/Dhaka` calendar range, maximum 366 days |
| `GET /admin/delivery-config`, `PATCH /admin/delivery-config` | Read/manage standard and express fees (poisha) and coverage areas; persisted overrides apply to checkout and coverage checks; `null` disables a fee |
| `GET /admin/audit-logs` | Paged, filterable, append-only sensitive-action history |

Admin order status edits never write `paymentStatus` or the payment ledger. Global fulfilment advances only one legal state at a time when all store groups are aligned; cancellation is limited to unpaid COD orders. Revenue includes only verified non-risk-held paid SSLCommerz orders with no refund state, or delivered COD orders independently marked paid; pending, failed, cancelled, refund-pending and refunded transactions are excluded. Demo-only orders/payments carry `isTestData` and a unique `seedBatchId` and are excluded from genuine metrics. Mixed orders retain a real combined payment, but report only genuine merchandise/revenue via `genuineSubtotalPoisha` and `genuineTotalPoisha`; demo lines are separately marked and excluded from store fulfilment and revenue. Platform revenue includes configured delivery fee in the genuine total; store reports use genuine merchandise and allocate discounts against the genuine subtotal.

## 11. Support and AI support (Phase 8)

All ticket endpoints require an authenticated active account. Customer ticket lists and details are owner-scoped; manager access is derived from the persisted manager/store association and restricted to that store's tickets; admins can access all. Ticket messages and lifecycle changes are append-only timeline events. Customers cannot set priority, status, assignee, actor, or store ownership. Admin assignment accepts only an active manager for that ticket's store; managers can self-claim unassigned tickets.

Ticket creation, replies, staff writes, and AI requests have dedicated in-memory per-IP rate limits; AI also has an atomic persisted quota of 10 provider requests per user per UTC day. The Gemini key is server-only. `/ai/ask` accepts bounded user/assistant conversation data but sends only the latest user message after PII/credential redaction, plus minimal matching catalogue facts, configured delivery data when relevant, and an explicitly requested order summary owned by that customer. The model only selects a supported topic/reference; server-built responses use allow-listed data and fixed policy text. Missing credentials, provider errors, invalid/uncertain selections, or unavailable facts produce a generic human-support escalation. No provider tools or mutation methods are exposed.
