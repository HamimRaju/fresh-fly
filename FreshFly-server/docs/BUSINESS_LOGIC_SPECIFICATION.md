# FreshFly — Business Logic Specification (Step 01 Planning)

**Status:** Rules distilled from the existing frontend behaviour + audit/integration docs. Where the mock UI invented behaviour, this doc replaces it with the server rule and says so. No undocumented features are invented.

## 1. Catalogue & availability

- A product is **purchasable** iff `status=active`, its store is not suspended, and `stockQty − reservedQty > 0`. Out-of-stock products remain visible (detail/wishlist) with add-to-cart disabled — matching current UI.
- Public catalogue query accepts exactly the shop URL params (`q, category, sort, min, max, stores, sale, page, limit`); filters apply server-side; `sort` enum: `recommended` (default ranking), `price-asc`, `price-desc`, `newest`, `discount`.
- Prices are manager-set, **admin-moderatable**, always re-validated server-side on every cart/order read. The ≥5 duplicated mock catalogues collapse into this one model.
- Delivery coverage (`GET /delivery/coverage`) is by configured area/zone list; the store-manager "map pin" is stored geo data only — no map provider is assumed (open decision).

## 2. Inventory

- Per-product counters: `stockQty` (on hand) and `reservedQty` (held by unpaid orders). Available = `stockQty − reservedQty`.
- **Reserve** at order placement (atomic conditional decrement of availability; insufficient stock for any line → whole order rejected, nothing reserved).
- **Commit** on payment confirmation (COD: on order acceptance flow per §5): `stockQty -= qty; reservedQty -= qty`.
- **Release** on payment failure/cancellation/expiry and on customer/manager cancellation before commit.
- Manager stock changes use `POST /store-manager/inventory/:productId/adjustments` with a signed delta and reason. A conditional atomic update forbids `stockQty < reservedQty`; the stock change and actor/store/product/previous/new/reason audit row commit in one transaction. Product edit/bulk endpoints cannot write `stockQty`.
- Low-stock badges in UI derive from counters server-side.

## 3. Cart, wishlist, coupons (server-priced)

- One server cart per authenticated user. **Guest cart stays client-local**; on login it merges by summing quantities, capped at availability, conflicts reported to the client (decision recorded here; alternative "discard guest" rejected as hostile).
- Line prices/totals are **resolved from products at read time** — the client never supplies prices (current client-side `computeTotals`/`FRESH10` logic becomes a display mirror only).
- Delivery fee: flat by method from server config (current mock spec: standard ৳40 / express ৳90 — **confirm real rates/zones before seed**, open item). Phase 7 admin config may persist integer-poisha overrides; absent overrides fall back to server env, and `null` disables that method. Free-shipping thresholds, if any, are data, not code constants.
- Coupon validation (server): exists, active, within validity window, subtotal ≥ minimum, per-user/global usage limits not exceeded. Discount computed on subtotal (percent type rounds half-up in poisha). Redemption is recorded **at order placement**, atomically with usage counters — validation alone never consumes a use.
- **Phase 3 implementation notes:** cart lines that become unpurchasable (archived/suspended/out-of-stock/insufficient) stay visible flagged and are excluded from subtotal/discount; an applied coupon is stored as a code only and re-validated on every read (discount drops to 0 with a reason if the cart shrinks below the minimum); delivery fee is `null` until `DELIVERY_FEE_*_POISHA` env is configured — never invented; redemption primitive `tryRedeemCoupon` (transactional) is implemented and concurrency-tested in Phase 3 and wired into order placement in Phase 4.
- Wishlist is user-scoped; adding is idempotent; items survive stock-out.

## 4. Checkout workflow

1. Authenticated customer submits `{addressId|inline address, deliveryMethod, paymentMethod, couponCode?, idempotencyKey}`.
2. Server loads cart → resolves products/prices → checks availability → computes totals (subtotal, delivery, discount, coupon) → **creates order** (snapshot items/address/totals, public number) → reserves stock → clears cart — all in one transaction per placement. Any failure rolls back all.
3. `paymentMethod=cod` → order proceeds to confirmation path (§5), `paymentStatus=unpaid` (pay on delivery).
4. `paymentMethod=sslcommerz` → order `pending_payment`; client calls `POST /payments/initiate` → redirect to gateway. **Cart is already cleared by successful order creation** (order now owns the items) — unlike today's mock, this happens only after a real server order exists, never on a simulated "payment".
5. Duplicate submission with same idempotency key returns the same order.

## 5. Order lifecycle (canonical state machine — server-owned)

`status`: `pending_payment → confirmed → processing → out_for_delivery → delivered`, with `cancelled` reachable pre-delivery per actor rules, and `failed` only as a payment-side outcome rolling back to `pending_payment`/cancelled per §6. (Exact label mapping to existing UI strings — Pending/Processing/Delivered/Cancelled etc. — is fixed at integration; the mock's free-form strings across customer/manager/admin modules get unified to this enum.)

| Transition | Actor | Guard |
|---|---|---|
| (create) → `pending_payment` | customer via checkout | paid-method = sslcommerz |
| (create) → `confirmed` | customer via checkout | COD |
| `pending_payment → confirmed` | system (IPN paid) | §6 exactly-once |
| `pending_payment → cancelled` | system/customer | payment failed/cancelled/expired, or customer cancels unpaid order |
| `confirmed → processing` | store manager (own group) | group-scoped; SSLCommerz order must already be paid by verified IPN |
| `processing → out_for_delivery → delivered` | store manager (own group) | sequential only |
| Admin global status change | admin | canonical one-step transition; all store groups must align; SSLCommerz confirmation remains IPN-only |
| Admin cancel | admin | unpaid COD only in Phase 7; paid orders require a verified refund flow, and unpaid SSLCommerz orders are not cancelled by this surface |
| `* → cancelled` (pre-delivery) | customer (own) / trusted system | existing order service owns stock release; managers do not cancel paid orders |
| COD collection/payment state | not writable by store-manager fulfilment APIs | delivery alone does not mark COD paid or change the payment ledger; a trusted collection process is still required |

Fulfilment groups (D5): each order carries one group per store; managers transition only their own group. Order-level status is the least-advanced active group; cancelled remains terminal. A verified SSLCommerz IPN advances all initial pending groups to confirmed.

## 6. Payment verification (SSLCommerz) & refunds

- **Initiate:** server creates session with `tran_id` bound to order, stores ledger row `initiated`, returns gateway URL. Amount/method from the order — never client input.
- **Return (success/fail/cancel):** lands the browser on the confirmation page only. It changes **nothing** — the page fetches status from `GET /orders/:id`. (This kills today's forgeable `?status=success → "Payment Verified"`.)
- **IPN (the only authority):** verify signature/`verify_sign`, then call SSLCommerz validation API with `val_id`; match `tran_id` + amount + currency against the ledger; idempotent transition `initiated/pending → paid` (duplicates/replays are no-ops); commit stock; move order to `confirmed`. Failure/cancel IPN → release reservation, order `cancelled` (retry creates a *new* payment session for a still-open order — policy: unpaid orders remain retryable until expiry window, then cancelled).
- **COD:** no gateway; `paymentStatus` remains unpaid until an independent collection-authority flow confirms receipt. Store managers cannot set it through fulfilment APIs.
- **Refunds:** admin-initiated via SSLCommerz refund API from a `paid` ledger row → `refund_pending`; `refunded` **only** on gateway refund confirmation (webhook/poll per provider docs). Partial refunds out of scope for pass 1 unless product asks. Manager/admin UIs must never mark refunds complete locally.
- Ledger is append-mostly: corrections are new rows/transitions, never edits to amounts.

### Phase 6 store reporting rules

- Business dates use `Asia/Dhaka` (UTC+06:00, no DST); report `from`/`to` are inclusive calendar dates, maximum 366 days.
- Gross order value is this store's merchandise line subtotal before coupon discounts and includes pending/cancelled placements. Delivery fees are not attributed to a store.
- Recognized revenue excludes pending, failed, cancelled, refund-pending and refunded attempts. SSLCommerz requires order `paymentStatus=paid` plus a non-risk-held `paid` ledger attempt with no refund state. COD requires `delivered` plus independently confirmed `paymentStatus=paid`.
- For multi-store orders, the order-level discount is allocated proportionally by store merchandise subtotal using integer poisha half-up rounding; this is a store-level net merchandise amount, not the gateway's full multi-store payment amount.

## 7. Permissions summary (business view)

- **Customer:** own profile/addresses/cart/wishlist/orders/tickets only; reviews only for delivered purchases (verified-purchase); cancel/retry within state rules.
- **Store manager:** own store profile; own-store products/inventory ( incl. bulk); own-group fulfilment; own-store sales/transactions/support queue. Cannot see other stores' orders, prices of others' stock actions, platform settings, or any user PII beyond order fulfilment needs.
- **Admin:** moderation across users/managers/stores/products/orders/transactions/tickets/settings; coupon/category management; refunds; exports are generated from server data (client CSV-of-fetched-rows pattern from manager sales is acceptable for pass 1).

### Phase 7 admin controls

- Every admin route requires an active authenticated admin; admin services re-read the persisted role/status before acting. User role/status writes reject self-changes, serialize last-active-admin checks, and revoke sessions on suspension. Store-manager assignment is one-store-only and transaction-guarded with the store write.
- Admin review deletion recomputes product rating totals in the same transaction. Store/category/product/coupon/user/order/delivery sensitive mutations append safe audit metadata; audit rows never contain credentials, raw request bodies, or gateway redirect URLs.
- Platform recognized revenue uses BDT poisha. SSLCommerz requires order `paymentStatus=paid`, a non-risk-held `paid` attempt, non-cancelled order status, and no refund-pending/refunded attempts. COD requires delivered + independently marked paid. Pending, failed, cancelled and refunded cases are excluded. Platform sums recognized order totals (including configured delivery fee); store reports retain store merchandise allocation.
- The admin order surface is read-only for payment attempts. It never writes payment status or ledger entries; there is no refund API in Phase 7.

## 8. Support, contact, newsletter, AI rules (brief)

- Phase 8 ticket references are issued atomically from the shared counter; categories, priorities and statuses are server-enumerated. A ticket's store association is derived from an owned order and optional matching order line; no unverified customer store claim is accepted. Unlinked or multi-store tickets remain admin-only.
- Customer tickets/replies are owner-scoped. Managers see only tickets whose persisted `storeId` matches their own persisted assignment; managers may claim unassigned tickets for their store but cannot assign other staff or close tickets. Admins can assign only active managers for the same store. Replies/status/priority/assignment events are append-only and access-scoped; admin writes also enter `adminauditlogs`.
- Create, reply, staff-write and AI endpoints use per-IP fixed-window limiters (in-memory, per instance). Message text is bounded and stripped of control characters/HTML tags. No attachments are accepted because storage is not implemented.
- Newsletter: idempotent by email; unsubscribe path required before any campaigns exist.
- AI support assistant: Gemini is optional/configured server-side; missing key, provider error, invalid selection, no relevant facts, or uncertainty returns human-support escalation. Ten provider requests per user/UTC day are guarded by an atomic persistent counter; provider calls have an IP limit and bounded tokens/context.
- The model is a topic/reference selector only. It has no tools and cannot execute changes. Final text/cards are composed by the server exclusively from active products in verified stores, configured delivery settings, an explicitly requested order owned by the caller, or fixed verified policy facts. Only the latest user message is sent after PII/credential redaction; internal ids, addresses, contact data, payment references, ticket conversations and secrets are excluded. Refund/order-change/payment-dispute/account-security requests are escalated immediately.
- Meal plans/shopping lists persist per user; adding a list to cart goes through the cart service (stock/price rules apply).

## 9. Open business decisions

Real delivery fees/zones · coupon catalogue rules beyond the `FRESH10` example · payment-expiry window for unpaid SSLCommerz orders · account-deletion retention (D7) · manager order-acceptance SLA/timeouts (if any) · COD refusal/no-show handling · human support staffing/SLA and message retention.
