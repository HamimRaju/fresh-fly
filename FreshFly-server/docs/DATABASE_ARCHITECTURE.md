# FreshFly — Database Architecture

**Status:** Current code-declared architecture after Database Phase Step 02. This document describes schemas and indexes, not a live Atlas inventory; no physical index reconciliation is claimed. Persistence is MongoDB Atlas; domain access uses Mongoose and Better Auth uses its MongoDB driver adapter.

## 1. Ownership rules

- **Better-Auth-owned collections** (`user`, `session`, `account`, `verification`) are created/managed by the adapter. Trusted admin/bootstrap paths write only server-owned `role`, `storeId`, and `status` fields through transaction-guarded admin services; public Better Auth hooks strip those fields from client updates. Passwords, accounts and session credentials are never included in admin DTOs.
- **Domain collections** are owned by exactly one module (see folder doc); cross-module references store ids (+ display snapshots where a historical record must not change).
- Everything money-bearing is integer **poisha** + `currency: "BDT"` (D2). Timestamps `createdAt/updatedAt` everywhere (Mongoose `timestamps`); actors (`createdBy/updatedBy`) on moderation-sensitive records.

## 2. Collections

| Collection | Module | Current key fields | Relationships / notes |
|---|---|---|---|
| `user` *(Better Auth)* | auth | email, name, image, **role**, **storeId?**, status, phone | Better Auth-owned; privileged fields are server-set only |
| `session`, `account`, `verification` *(Better Auth)* | auth | adapter-managed | Password hashes live in `account` — never logged, never in domain collections |
| `addresses` | users | userId, label, name, phone, street, apartment, area, city, postalCode, notes, isDefault | **Separate collection `addresses`** (Phase 5 decision: the `user` collection is Better Auth-owned, so domain code must not write it). Max 10 per customer; partial unique index `uniq_default_address_per_user` on `{userId}` where `isDefault: true` guarantees one default; index `{userId, createdAt}`. Checkout snapshots the chosen address onto the order regardless |
| `stores` | stores | name, **required unique slug**, description, logo, cover, address/area, hours, isOpen, geo{lat,lng}?, status (pending/verified/rejected/suspended), managerId | `managerId → user`; one-store assignment is enforced transactionally in services, not by a unique index |
| `categories` | categories | name, slug (unique), image?, sortOrder, isActive | Referenced by `products.categoryId` |
| `products` | products | name, globally unique slug, sku?, unit, pricePoisha, compareAtPoisha?, categoryId, storeId, images[], imageAsset? (Cloudinary provider/URL/publicId/format/dimensions/bytes/createdAt), stockQty, reservedQty, status (active/draft/archived), ratingAvg, reviewCount, description, nutrition{}?, badges | New slugs are based on store slug + product name to avoid cross-store collisions while keeping public slug lookup unambiguous. SKU unique per store when present. Uploaded primary-image metadata is persisted only after server-side validation and provider upload. Availability derived: `status=active && stockQty-reservedQty>0` |
| `reviews` | reviews | productId, userId, rating, comment, verifiedPurchase | Unique `(userId, productId)`; aggregates roll up to product |
| `carts` | cart | userId (unique), items[{productId, quantity}], couponCode? | One cart per user. Line prices **not stored as truth** — resolved from products at read/checkout |
| `wishlists` | wishlist | userId (unique), productIds[] | Out-of-stock products stay listed |
| `coupons` | coupons | code (unique), type (percent/fixed), value, minSubtotal?, startsAt/endsAt, usageLimit?, perUserLimit?, isActive | Client `FRESH10` is a seed example only; real rules defined by data |
| `couponredemptions` | coupons | couponId, userId, optional orderId, discountPoisha, subtotalPoisha | Redemption ledger; `{couponId,userId}` supports usage counting; no unique `orderId` index is declared |
| `orders` | orders | publicOrderNo `#FF-…` (unique), userId, **items snapshot**[{productId,storeId,name,slug,unit,pricePoisha,quantity,lineSubtotalPoisha,image}], totals{subtotalPoisha,discountPoisha,deliveryFeePoisha,totalPoisha}, address snapshot, deliveryMethod, status, paymentStatus, paymentMethod, couponCode?, fulfilmentGroups[{storeId,status,productIds}], idempotencyKey (unique per user), placedAt | Items are **snapshotted** (price/name at purchase). Discount is stored as one aggregate amount. Fulfilment groups are per store; order-level status is a roll-up |
| `payments` (ledger) | payments | orderId, publicOrderNo, userId, tranId (unique), amountPoisha, currency, status (`initiated/paid/failed/cancelled/expired/refund_pending/refunded`), gatewayUrl, valId, bankTranId, cardBrand, gatewayStatus, riskHold, initiatedAt/confirmedAt, refundRef | Append-mostly ledger; `tranId` is the unique gateway attempt key. `valId` is not uniquely indexed. Attempt status is defined by the orders state machine |
| `stockadjustments` | inventory | storeId, productId, actorId, delta, previousQty, newQty, reason, timestamps | Append-only manager adjustment audit; product update and audit insert share a transaction; order reservation/commit remains in the orders service |
| `adminauditlogs` | admin | actorId, action, targetType, targetId, safe change metadata, createdAt | Append-only sensitive admin actions; explicitly pinned Mongoose collection name. Password/session data, payment gateway URLs and raw request bodies are excluded |
| `deliveryconfigs` | delivery/admin | key=`delivery`, optional standardFeePoisha, expressFeePoisha, coverageAreas | Admin-managed values override server env defaults; `null` disables a fee and empty coverage list means no configured zones |
| `admin_guard` | admin | singleton `_id=active-admin-count`, revision | Transaction write-lock used to serialize concurrent last-active-admin role/status checks; contains no user secrets |
| `supporttickets` | support | unique `#SUP-…` reference, userId, derived storeId/orderId/productId, subject, category, priority, status, assigneeId, lastActivityAt | Customer owner only; admin all; managers only persisted assigned store. Store linkage is derived from an owned order and optional matching line item |
| `supportticket_events` | support | ticketId, actorId/role, type, optional message/from/to values, createdAt | Append-only message/history timeline; ticket mutations write their event in the same transaction. Timeline DTOs omit actor ids and manager ids |
| `ai_daily_usage` | ai | userId, UTC dayKey, provider request count | Unique `(userId,dayKey)`; atomic guarded increment; old usage rows expire after 90 days |
| `contactmessages` | support | name, email, message, createdAt | **Planned; no model/API implemented** |
| `newslettersubscriptions` | newsletter | email (unique), subscribedAt, status | **Planned; no model/API implemented** |
| `mealplans`, `shoppinglists` | ai | userId, plan/list payload (items snapshot), generatedFrom? | **Planned; no model/API implemented** |
| `notifications` | *(phase 2)* | userId, type, payload, readAt | **Planned collection, no API/UI in pass 1** — no notification centre exists in the frontend |
| `counters` | orders/support | name, seq | Atomic public-number sequences (`#FF-…`, `#SUP-…`) — never `count()+1` |

## 3. References vs embedding — rationale

- **Reference** when the target is shared, independently lifecycle-managed, or unbounded: products→store/category, order→user, payment→order, cart items→product.
- **Embed/snapshot** when data is owner-bounded or must freeze history: addresses on user (bounded), order items + address (legal/financial snapshot — later product edits must not rewrite an order), cart/wishlist item lists (bounded by UX). Ticket messages/events are separate append-only records so conversation growth cannot overflow a ticket document.
- Denormalised-but-recomputable fields are allowed only where the owning service maintains them transactionally (product `ratingAvg/reviewCount`, stock counters).

## 4. Indexes (declared by the current schemas)

- Unique: adapter-managed `user.email`; `products.slug`; partial-unique `products(storeId,sku)` when SKU is a string; `categories.slug`; `stores.slug`; `carts.userId`; `wishlists.userId`; `coupons.code`; `orders.publicOrderNo`; `orders(userId,idempotencyKey)`; `payments.tranId`; `reviews(userId,productId)`; `supporttickets.reference`; `ai_daily_usage(userId,dayKey)`; `counters.name`; `deliveryconfigs.key`; partial-unique default address.
- Non-unique field indexes: categories `{sortOrder,isActive}`; stores `{status,managerId}`; products `{categoryId,storeId,status,pricePoisha}`; orders `{userId,status,paymentStatus}`; payments `{orderId,userId,status}` and sparse `valId`; coupons `{isActive}`; coupon redemptions `{couponId,userId}`; stock adjustments `{storeId,productId}`; admin audit `{actorId}`; support ticket `{userId,storeId,orderId,category,priority,status,assigneeId,lastActivityAt}`; support events `{ticketId,type,createdAt}`.
- Compound indexes: products `{storeId,status}`, `{categoryId,status}`, and partial-unique `{storeId,sku}`; orders unique `{userId,idempotencyKey}`, `{userId,createdAt:-1}`, `{status,createdAt:-1}`, `{fulfilmentGroups.storeId}`, `{fulfilmentGroups.storeId,createdAt:-1}`; payments `{orderId,createdAt:-1}`, `{status,createdAt:-1}`; reviews unique `{userId,productId}`; coupon redemptions `{couponId,userId}`; stock adjustments `{storeId,createdAt:-1}`, `{storeId,productId,createdAt:-1}`; admin audit `{createdAt:-1,_id:-1}`, `{targetType,targetId,createdAt:-1}`; support tickets `{userId,lastActivityAt:-1}`, `{storeId,status,lastActivityAt:-1}`, `{assigneeId,status,lastActivityAt:-1}`; support events `{ticketId,createdAt:-1,_id:-1}`; AI usage unique `{userId,dayKey}`.
- TTL: `ai_daily_usage.createdAt` expires after 90 days; payment expiry remains a status transition, never a TTL delete. Better Auth owns its indexes. Some single-field declarations overlap compound-index prefixes; no index removals or live-index claims are made here.

## 5. Validation & integrity

- **API edge (zod):** shape, types, ranges (qty>0, price>0, BD phone, email) — rejects bad input with `VALIDATION_ERROR`.
- **Persistence (Mongoose):** required fields, enums, ranges, and timestamps; API Zod validators additionally enforce integer poisha/quantities. Cross-document references and business invariants are service-checked; MongoDB has no foreign keys or collection-level `$jsonSchema` validators in this implementation.
- **State machines** are service-level (allowed-transition maps), not schema magic — see business doc.
- **Transactions** (replica set): order placement, payment confirmation, stock reserve/release coupled ops. Single-doc ops elsewhere must still be atomic (`findOneAndUpdate` with guards, e.g. stock decrement `stockQty: {$gte: qty}`).
- Phase 7: user role/status changes and manager assignment pair related account/store fields with the audit record in a transaction; suspending a user also deletes that user’s sessions. Concurrent admin count changes serialize through `admin_guard`.
- Phase 8: ticket creation, replies, status/priority changes and assignment pair mutations with append-only timeline events in transactions; admin support writes also append safe `adminauditlogs`. AI daily quota increments are atomic and charged before provider calls; provider failure does not refund quota.
- **Index/migration discipline:** schema index declarations are canonical; Mongoose `autoIndex` is enabled only outside production. No migration runner is implemented yet. The declarations were not changed during Step 02 and no live index inventory was read. Each future migration must have a stable version/checksum, dry-run plan, exact-target guard, duplicate-key preflight, and a migration-ledger record. Apply additive `createIndex` operations first, then verify `listIndexes` and relevant query plans. Never call `syncIndexes()` or combine index drops with an additive migration; remove obsolete indexes only in a separately reviewed migration after backup and usage review.

## 6. Open database decisions

D1 separate cached Mongoose + Better Auth driver pools (see `DATABASE_CONNECTION_STRATEGY.md`) · D2 poisha · D5 fulfilment groups vs single-store checkout · public product slugs remain globally unique and are store-qualified · retention/deletion policy for orders/payments (financial records: retain, anonymise user link on account deletion per D7).
