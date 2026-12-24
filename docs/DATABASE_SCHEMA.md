# Database Schema (Proposal) — Fresh Fly / MongoDB Atlas

> Historical design reference. The implemented schema and indexes are maintained in `FreshFly-server/docs/DATABASE_ARCHITECTURE.md`; Phases 0–8 use MongoDB Atlas and Mongoose models. Reference-vs-embed choices below are superseded where that document differs.

## users
- Purpose: accounts + roles. Fields: `name` (string, req), `email` (string, req, unique, lowercase), `passwordHash` (string, req, never returned), `role` enum `customer|storeManager|admin` (req), `phone?`, `address?` (string/object), `isActive` bool default true, timestamps.
- Ownership: self; Admin manages all. Indexes: unique `email`.

## stores
- Purpose: vendor storefronts. Fields: `name`, `description?`, `image?`, `location/address`, `owner` → ref `users` (storeManager, req), `isActive`, timestamps.
- Ownership: only `owner` (or Admin) may update/delete. Indexes: `owner`, text on name/location.

## categories
- Purpose: product taxonomy. Fields: `name` (unique), `slug` (unique), `image?`, `description?`, timestamps. Admin-managed (Store Manager may use assigned categories per assignment rules — TBD).

## products
- Purpose: sellable items per store. Implemented money is integer poisha; fields include `name`, `description`, `pricePoisha`, `unit`, `images[]`, `categoryId`, `storeId`, `stockQty`, `reservedQty`, `status`, and optional `sku`.
- Ownership: assigned manager or Admin only. SKU is unique per store when present. Inventory changes go through audited adjustments, never general product edits.

## carts
- Purpose: one active cart per customer. Fields: `user` → ref (unique), `items[]` embedded `{product → ref, quantity, priceAtAdd?}` (price re-validated at checkout — never trusted), timestamps.
- Embed justified: items are only meaningful within this cart, small bounded list. Ownership: owner only.

## orders
- Purpose: placed purchases + fulfilment. Current implementation snapshots order items and addresses, stores integer-poisha totals, and embeds one `fulfilmentGroup` per store. Group status is the manager-owned lifecycle; customer/manager views scope groups and items.
- Ownership/checks: customer own only; Store Manager own group only; Admin all. Indexes include `userId`, `status`, and `fulfilmentGroups.storeId + createdAt`.

## payments
- Purpose: auditable payment attempts. Fields: `order` → ref (req), `user` → ref, `transactionId` (SSLCommerz tran_id, unique), `gatewayStatus`/`status` enum `initiated|success|failed|cancelled`, `amount` (server-set), `currency`, `method?`, `rawCallback?` (sanitised metadata, no secrets), timestamps.
- Rules: one `success` per order; callbacks idempotent (see PAYMENT_INTEGRATION.md). Indexes: unique `transactionId`, `order`.

## Other collections
None initially. Add (e.g. `aiChats`/`sessions`) only when a requirement justifies it — record justification here first.

## Inventory & consistency
Order reservation/commit/release happens transactionally in the orders service. Manager stock adjustments use conditional updates and append `stockadjustments` audit rows in the same Atlas transaction; the guard preserves `stockQty >= reservedQty`.

## stockadjustments
- Append-only record of manager stock changes: `storeId`, `productId`, `actorId`, signed `delta`, previous/new quantity, required reason, and timestamps.
- Product and audit changes commit together; managers cannot supply a different store id or directly set `stockQty` through product CRUD.

## Analytics
Aggregation pipelines over `orders`/`products` (revenue, order counts by status/store/day) — read-only, no materialised copies until volume justifies.

## Phase 7 admin additions
- Better Auth `user.status` is server-owned `active|suspended`; admin suspension revokes sessions. Admin DTOs whitelist public identity/access fields only.
- `admin_audit_logs` is append-only (`actorId`, action, target type/id, safe change metadata, timestamp).
- `deliveryconfigs` persists optional standard/express poisha fees and delivery coverage areas; server env values remain fallback defaults.
- `admin_guard` is a metadata-only transaction lock for last-active-admin protection.

## Phase 8 support and AI additions
- `supporttickets`: server-issued reference, customer owner, store/order/product links derived from an owned order, subject, enumerated category/priority/status, optional manager assignee, and last activity timestamp.
- `supportticket_events`: append-only ticket creation, reply, status, priority, and assignment history; event access follows the parent ticket scope.
- `ai_daily_usage`: unique `(userId,UTC dayKey)` quota counter, atomic increment, 90-day TTL. No chat transcripts or provider prompts are persisted.
