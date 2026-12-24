# Step 03 Phase 3 — Cart, Wishlist & Coupons: Implementation Report

**Status: PASS (live-verified against Atlas, 2026-12-22/23).** `npm test`: **108/108 pass** (17 live cart/coupon integration + 11 new unit; all Phase 0–2 suites intact), typecheck/lint/build clean.
Roadmap phase implemented: **Phase 3 — Cart, wishlist, coupons** (`BACKEND_IMPLEMENTATION_ROADMAP.md` §2). No orders/payments/stock-reservation. No frontend files. No new dependencies.

## 1. Cart domain (`modules/cart`)
- One server cart per authenticated customer (`carts.userId` unique), scoped **only** by the session user id — every query filters by it; cross-customer item access → 404 (tested).
- Endpoints (all `customer`-only; 401 anon / 403 other roles):
  - `GET /api/v1/cart` — lines with server-resolved prices + full pricing breakdown.
  - `POST /api/v1/cart/items` `{productId, quantity}` — merges into existing line (no duplicate lines); stock-capped → 409 (with `availableQty`), nothing mutated.
  - `PATCH /api/v1/cart/items/:productId` `{quantity}` — set quantity; **0 removes**; >available → 409.
  - `DELETE /api/v1/cart/items/:productId`, `DELETE /api/v1/cart` (clears items + coupon).
  - `POST /api/v1/cart/merge` — guest-merge rule: sums quantities, **caps at availability**, returns `{cart, conflicts[]}` (unavailable → applied 0 with reason).
- Item identity follows API_SPEC §6 (`:productId`, not subdocument id).
- Product validation on add/update: malformed id → 400; unknown → 404; draft/archived/out-of-stock → 409; suspended/missing store → 409. Lines that become unavailable later stay visible flagged (`unavailableReason`: `not_active|store_suspended|out_of_stock|insufficient_stock|not_found`) and are **excluded from subtotal/discount** until repaired.
- Strict zod: client `pricePoisha`/`discountPoisha`/`totalPoisha`/`storeId` → 400 (tampering tested). Multiple stores per cart supported (lines carry `storeId`; no single-store restriction in the model).

## 2. Pricing engine (`modules/cart/pricing.service.ts`)
- Pure, reusable: inputs are MongoDB-resolved product docs + quantities; outputs integer-poisha breakdown `{currency:"BDT", lines[{pricePoisha, quantity, lineSubtotalPoisha, availableQty, inStock}], itemCount, subtotalPoisha, discountPoisha, deliveryFeePoisha, totalPoisha}`.
- No floating-point money math anywhere; percent discounts use integer half-up rounding `(eligible·pct + 50) / 100` floored (unit-tested incl. exact-.5 case).
- Delivery fee: only when a method is requested **and** `DELIVERY_FEE_STANDARD_POISHA` / `DELIVERY_FEE_EXPRESS_POISHA` env is configured; otherwise `null` and excluded from total — **never invented** (fees still unconfirmed, per business doc). Cart reads pass no method, so fee is `null` (unit-tested).

## 3. Coupons (`modules/coupons`)
- Model: `code` (unique, UPPERCASE-normalized), `type fixed|percent`, `valuePoisha` / `valuePercent` (exactly the matching one required), `maxDiscountPoisha` cap, `minSubtotalPoisha`, `startsAt`/`endsAt`, `isActive`, `usageLimit`, `perUserLimit`, `usedCount`, `applicableProductIds`/`applicableStoreIds` (empty = whole cart; discount base = eligible purchasable subtotal).
- Admin management: `GET/POST /api/v1/admin/coupons`, `PATCH/DELETE /:id` (delete 409 if redemptions exist; `usedCount` never client-settable).
- Customer: `POST /api/v1/cart/coupon` (apply), `DELETE /api/v1/cart/coupon`, `POST /api/v1/coupons/validate` (preview against current cart). Apply stores only the code on the cart; discount is **recomputed on every read** — if the coupon later becomes invalid (e.g. cart shrinks below minimum) the DTO shows `applied:false` + reason with discount 0 (tested).
- **Preview/apply never consumes a use.** Redemption is `tryRedeemCoupon()` — transactional (replica-set session): re-validates window/minimum/limits from counts read *inside* the transaction, inserts a `couponredemptions` row, increments `usedCount`; any failure rolls back everything. This is the exact primitive Phase 4 order placement will call atomically with order creation. HTTP has no redeem endpoint in Phase 3 by design.

## 4. Wishlist (`modules/wishlist`)
- `GET /api/v1/wishlist`, `POST /:productId` (idempotent `$addToSet`), `DELETE /:productId` (idempotent). Customer-only. Out-of-stock items retained with `inStock:false`; suspended-store items flagged `unavailableReason:"store_suspended"`.

## 5. Files created/modified
Created: `src/modules/cart/{cart.model,cart.validator,cart.service,pricing.service,cart.routes}.ts`, `src/modules/coupons/{coupons.model,coupons.validator,coupons.service,coupons.routes}.ts`, `src/modules/wishlist/{wishlist.model,wishlist.service,wishlist.routes}.ts`, `tests/unit/cart-pricing.test.ts`, `tests/integration/cart.test.ts`, this report.
Modified: `src/config/env.ts` (optional delivery-fee envs), `src/modules/router.ts` (mounts), `package.json` (test list), `tests/integration/catalogue.test.ts` (shop queries scoped to own stores — parallel test files share one Atlas DB, global counts would be polluted), `docs/API_SPECIFICATION.md`, `docs/DATABASE_ARCHITECTURE.md`, `docs/BUSINESS_LOGIC_SPECIFICATION.md`, `docs/AUTHENTICATION_TESTING_REPORT.md`.

## 6. API endpoints (new)
`GET /cart` · `POST /cart/items` · `PATCH /cart/items/:productId` · `DELETE /cart/items/:productId` · `DELETE /cart` · `POST /cart/coupon` · `DELETE /cart/coupon` · `POST /cart/merge` · `GET /wishlist` · `POST /wishlist/:productId` · `DELETE /wishlist/:productId` · `POST /coupons/validate` · admin `GET/POST /admin/coupons`, `PATCH/DELETE /admin/coupons/:id`. All under `/api/v1`, standard envelope.

## 7. Database changes
New collections: `carts` (unique userId; embedded items), `wishlists` (unique userId), `coupons` (unique code), `couponredemptions` (couponId+userId index; created only by transactional redemption). Catalogue/Better Auth collections untouched.

## 8. Test evidence (exact counts)
Live Atlas run (sourced `.env`, test-process-only DNS override):
- `npm test`: **108 tests, 108 pass, 0 fail, 0 skipped** (Phase 0–2 suites intact: 80 − 11 new unit − 17 new integration = 80 previous all still green).
- New unit `cart-pricing.test.ts` (11): fixed/percent/cap discount math incl. half-up .5 case; window/limit evaluation; pricing breakdown (unpurchasable excluded, delivery null); tamper-rejecting validators.
- New integration `cart.test.ts` (**17/17**), mapping task §8: 1 empty-cart retrieve · 2 add · 3 update qty (+0 removes) · 4 remove · 5 clear · 6 cross-customer 404s · 7 draft/archived/out-of-stock 409 · 8 suspended-store 409 + wishlist flag · 9 stock-cap 409 no-mutation · 10 price tamper 400 · 11 subtotal/total 25000+24500 flows · 12 fixed 500 · 13 percent 10%/cap 1000 · 14 below-minimum 400 + dynamic invalidation · 15 expired 400 · 16 inactive 400 · 17 global-limit via redemption · 18 per-user limit · 19 concurrency: **8 parallel redeems vs limit 3 → exactly 3 succeed**, ledger `usedCount==3` == redemption rows · 20 rollback: failed redeem leaves zero rows + unchanged counter. Plus apply-never-consumes assertion, merge capping/conflicts, admin gates, duplicate-code 409.
- Cleanup asserted in `after` (carts/wishlists/coupons/redemptions/products/users zero-residual).
- Note: first full-suite run exposed cross-file pollution (parallel files share Atlas; catalogue global counts broke) — fixed by scoping catalogue shop assertions to its own stores; rerun 108/108.

## 9. Security & concurrency
- Identity only from session; all cart/wishlist queries userId-scoped; prices only from DB; coupon codes normalized server-side; discount recomputed per read, never stored.
- Coupon abuse: expired/inactive/not-started/below-minimum/limit-exceeded all rejected server-side with distinct safe reasons; client discount amounts rejected by strict schemas.
- Concurrency: redemption counts are checked and written inside `withTransaction` with the counter increment in the same tx; concurrent test proves no over-redemption. Write-conflict aborts surface as errors (409 at order layer in Phase 4).

## 10. Remaining blockers
- **Redemption at HTTP level arrives with orders (Phase 4)** — `tryRedeemCoupon` is ready and tested, deliberately not exposed now (applying ≠ redeeming).
- Delivery fee values/zones unconfirmed → fees `null` until configured (env ready).
- Guest merge exists server-side; frontend invocation on login is the paired frontend task.
- Stock reservation lifecycle is Phase 4 (counters respected read-only here: available = stock − reserved).

## 11. Verdict
Phase 3 (Cart, wishlist, coupons): **PASS**. Stopping here per instructions — **Phase 4 not started, awaiting approval.**
