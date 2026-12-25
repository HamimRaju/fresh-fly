# API Documentation — Fresh Fly (Design Reference)

> Historical design reference; the running contract is `FreshFly-server/docs/API_SPECIFICATION.md`. Implemented backend phases and current verification are documented in the phase reports under `FreshFly-server/docs/`. Base: `/api/v1`. Envelope: success `{success:true,data,message?}`, error `{success:false,error:{code,message}}`; lists add `meta:{page,limit,total,totalPages}`.

## Authentication
| Method & path | Role | Purpose / request → response |
|---|---|---|
| `POST /auth/register` | public | `{name,email,password}` → user+token/session. Validate email format, password strength. |
| `POST /auth/login` | public | `{email,password}` → user+token/session. |
| `POST /auth/logout` | any auth | Invalidate session/token. |
| `GET /auth/me` | any auth | Current user profile. |

## Users (Admin)
`GET /admin/users` (paged search/filter), `GET /admin/users/:id`, `PATCH /admin/users/:id` `{role?,status?}` — Admin only; strict role/status DTO, no self-change or last-active-admin lockout; suspension revokes sessions.

## Stores
`GET /stores` (public list), `GET /stores/:id` (public), `POST /stores` (Admin; or Store Manager creates own — confirm rules), `PATCH /stores/:id`, `DELETE /stores/:id` (owner/Admin).

## Categories
`GET /categories` (public), `POST/PATCH/DELETE /categories` (Admin).

## Products
`GET /products` (public; query: `search,category,store,minPrice,maxPrice,available,page,limit,sort`), `GET /products/:id`, `POST /products` (Store Manager own store / Admin; validate price≥0, stock≥0, store ownership), `PATCH/DELETE /products/:id` (owner/Admin).

## Cart (Customer)
`GET /cart`, `POST /cart/items {productId,quantity}`, `PATCH /cart/items/:productId {quantity}`, `DELETE /cart/items/:productId`, `DELETE /cart` — own cart only; prices recomputed server-side.

## Orders
`POST /orders` (Customer; `{address}` from server cart → creates order + initiates payment), `GET /orders` (Customer: own; Store Manager: own-store; Admin: all; filters status/date), `GET /orders/:id` (same scoping), `PATCH /orders/:id/status` (Store Manager own-store / Admin; valid transitions only).

## Payments
`POST /payments/initiate {orderId}` → SSLCommerz redirect payload (server-only creds), `POST /payments/success|fail|cancel` (callback, signature/validation server-side), `POST /payments/ipn` (server-to-server, idempotent). See PAYMENT_INTEGRATION.md.

## Admin
See `FreshFly-server/docs/API_SPECIFICATION.md` §10 for the Phase 7 contract:
- Dashboard and bounded Dhaka-date sales/revenue/orders/users/stores/products reports.
- Store create/profile edit/review/activation and single-store manager assignment.
- Category/product/review and coupon moderation through their owning services.
- Cross-store order/payment read views. Status changes use canonical guards; they never mark payments paid or mutate the ledger. SSLCommerz remains IPN-authoritative.
- Persisted delivery fee/coverage configuration and append-only `/admin/audit-logs`.

## Store Manager
All routes below are scoped to the session's assigned store in both route and service/database queries:
- `GET /store-manager/dashboard`
- `GET|POST /store-manager/products`, `GET|PATCH|DELETE /store-manager/products/:id`, `PATCH /store-manager/products/bulk` (price/status only); product filters support search, category and status.
- `POST /store-manager/products/:id/images` accepts authenticated `multipart/form-data` with one `image` file (JPEG, PNG, or WebP; maximum 5 MiB). Store Manager role and assigned-store ownership are checked server-side; decoded image dimensions/pixels are bounded and uploads are rate-limited. Success returns the updated product DTO in the standard envelope. Cloudinary credentials remain server-only; live provider authentication is not yet verified.
- `GET /store-manager/inventory`; `POST /store-manager/inventory/:productId/adjustments` with `{delta,reason}`; paged adjustment audit history at the same path.
- `GET /store-manager/orders`, `GET /store-manager/orders/:id`, and `PATCH /store-manager/orders/:id/fulfilment` with a sequential status.
- Bounded date reports at `GET /store-manager/reports` (`from`/`to`, maximum 366 days), with `/sales` as an alias and paged read-only `/transactions`.

Inventory changes cannot reduce stock below reserved quantities and are audited transactionally. Fulfilment cannot mutate payment status or payment ledger entries.

## AI Assistant
`POST /ai/ask {messages,orderId?}` (customer) → grounded Fresh Fly support answer or human-support escalation. Gemini is a server-side topic/reference selector only; server composes responses from verified data, applies per-IP and 10-requests/user/UTC-day limits, and exposes no mutation tools. See `docs/AI_ASSISTANT.md` and the Phase 8 report.

## Customer Support
- `POST /support/tickets` `{subject,category,message,orderId?,productId?}` — customer only; reference issued server-side; related order/product ownership checked.
- `GET /support/tickets`, `GET /support/tickets/:id`, `GET /support/tickets/:id/history` — customers see own tickets, managers only tickets for their persisted assigned store, admins all.
- `POST /support/tickets/:id/replies` — customer/staff conversation; immutable replies and events; foreign tickets return 404.
- `PATCH /support/tickets/:id/status` — admin or owning-store manager (manager cannot close); customer reply reopens resolved/closed tickets.
- `PATCH /support/tickets/:id` and `/assignment` — admin-only priority/status and manager assignment; manager must be active and own the ticket's store.
- `POST /support/tickets/:id/claim` — manager self-claims an unassigned ticket in their own store.

Writes are rate-limited; privileged support changes are recorded in ticket history and admin audit logs.

## Dashboard analytics
`GET /admin/dashboard`, `GET /store-manager/dashboard` — MongoDB counts/aggregations. Store-manager revenue uses verified, non-refunded payments, Bangladesh business-day boundaries (`Asia/Dhaka`), and a documented proportional discount allocation; COD is recognized only after delivered and independently marked collected.
