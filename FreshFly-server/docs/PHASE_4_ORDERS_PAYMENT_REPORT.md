# Backend Phase 4 — Orders & SSLCommerz Payment System: Implementation Report

**Status: IMPLEMENTED + VERIFIED against live Atlas with a fake gateway. No live
sandbox payment was performed** (see §9). Date: 2026-12-23.
Predecessor state: Phase 0–3 complete (108/108 baseline re-verified this session).

## 1. Implemented modules

| Module | Files | Responsibility |
|---|---|---|
| `integrations/sslcommerz` | `client.ts` (replaces `.gitkeep`) | Only gateway-touching code. `HttpSslCommerzClient` (initiate/validate/verify-sign), poisha↔taka conversion, tran-id generation. `SslCommerzClient` interface — tests inject fakes; CI never calls the gateway. |
| `modules/orders` | `orders.model.ts`, `orders.service.ts`, `orders.validator.ts`, `orders.routes.ts`, `state-machine.ts` | Checkout, order snapshots, lifecycle, cancellation, stock commit/release, lazy payment expiry, public order numbers (`counters`). |
| `modules/payments` | `payments.model.ts`, `payments.service.ts`, `payments.validator.ts`, `payments.routes.ts` | Payment ledger, initiation/resume/retry, browser-return (read-only), authoritative IPN processing. |

Modified (surgical, backwards-compatible): `config/env.ts` (SSL pair validation +
`ORDER_PAYMENT_EXPIRY_MINUTES`); `coupons.service.ts` (`redeemCouponInSession` /
`releaseCouponRedemptionInSession` extracted — `tryRedeemCoupon` behaviour and
Phase-3 tests unchanged); `cart.service.ts` (`resolveLines`/`eligibleSubtotal`
exported + optional transaction session); `modules/router.ts` (mounts);
`app.ts` (`express.urlencoded` for gateway form callbacks); `.env.example`
(placeholders); `package.json` (test list). No frontend files touched. No new
dependencies. `.env` untouched. `.gitkeep` in `integrations/sslcommerz` removed
(placeholder superseded by `client.ts`).

## 2. API endpoints (all under `/api/v1`, standard envelope)

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /orders` | customer | Checkout from cart. `{address, deliveryMethod, paymentMethod: cod\|sslcommerz, couponCode?, idempotencyKey}` — strict schema (client totals/prices/status → 400). 201 first, 200 on idempotent replay. |
| `GET /orders?status&page&limit` | customer | Own orders only, paged + `meta`. |
| `GET /orders/:id` | customer (own) | `:id` = internal id or `#FF-…` public number; foreign → 404. Confirmation page consumes this (never query params). |
| `POST /orders/:id/cancel` | customer (own) | Eligibility-guarded; releases stock + coupon exactly once. |
| `POST /payments/initiate {orderId}` | customer (own) | Rate-limited (30/min). Returns `{gatewayUrl, tranId, …}`; amount from order. Resumes an initiated attempt (same tran), else creates a new tran. |
| `POST /payments/retry/:orderId` | customer (own) | Alias of initiate for unpaid orders (new tran after a failed attempt). |
| `GET\|POST /payments/return` | public (gateway) | **Read-only**: 302 → `{CLIENT_URL}/order-confirmation?orderId=#FF-…`. Changes no state. |
| `POST /payments/ipn` | gateway (signature + validation API) | The original Phase 4 settlement path. The current sandbox integration also accepts a successful browser return only after independent provider validation. Form-urlencoded. |

## 3. Order lifecycle (`state-machine.ts`, single source)

`pending_payment → confirmed → processing → out_for_delivery → delivered`, with
`cancelled` reachable pre-delivery per guards, and `failed` existing only as a
payment-attempt outcome (ledger), never an order status.
Phase 4 transitions implemented: create→`pending_payment` (SSL) / create→`confirmed`
(COD) / `pending_payment→confirmed` (server-verified SSLCommerz success) / →`cancelled` (customer
cancel of unpaid orders, COD cancel pre-delivery, lazy payment expiry).
Manager fulfilment transitions are Phase 6 (groups are snapshotted now, status mirrored).

Customer-cancel eligibility: `paymentStatus != paid` AND (`pending_payment`, or
`confirmed` COD). Paid orders → 409 (admin refund path, Phase 7).

## 4. Payment lifecycle

Ledger statuses: `initiated → paid | failed | cancelled | expired → (refund_pending → refunded, Phase 7)`.
Forward-only guarded transitions; `paid` never downgrades; duplicate IPN on a
paid attempt is a verified no-op (200).

IPN pipeline (`processIpn`): signature check (`verify_sign` =
md5(store_password + values in `verify_key` order), constant-time) → ledger
lookup by `tran_id` → for `VALID`: validation-API call (`val_id`), requiring
status `VALID|VALIDATED`, matching `tran_id`, poisha-exact amount, `BDT`
currency → `risk_level=1` holds for manual verification (official guidance) →
single transaction: payment→`paid`, order→`confirmed`+`paid`, stock commit.
For `FAILED/CANCELLED/EXPIRED/UNATTEMPTED`: attempt marked accordingly; order
stays retryable with reservation intact, except `EXPIRED` past the payment
window, which lazily cancels the order (stock+coupon released).
Unknown tran / bad signature / amount mismatch → rejected, **zero state change**,
alert-level log with safe fields only (never payloads, card numbers, credentials).
Card numbers are never stored; only `bankTranId`, `cardBrand`, `valId`, gateway status word.

## 5. Inventory reservation strategy

- Per-product counters (Phase 2): available = `stockQty − reservedQty`.
- SSL checkout: **reserve** (`reservedQty += qty`) via atomic conditional update
  (`status=active AND stockQty−reservedQty ≥ qty`) inside the placement
  transaction — whole order rejected if any line fails (nothing reserved).
- IPN paid: **commit** (`stockQty −= qty, reservedQty −= qty`, guarded
  `reservedQty ≥ qty`) in the payment transaction. COD: commit at acceptance
  (business §2) in the placement transaction.
- Release paths: customer cancel, lazy expiry (initiate-time check — no cron,
  Vercel-safe), expired-IPN. All flips guarded by internal `stockState`
  (`reserved|committed|released`) so retries/races cannot double-deduct or
  double-release. Concurrent-checkout test: 6 buyers vs stock 3 → exactly 3
  succeed, `reservedQty == 3`, losers 409 (transient tx contention surfaces as
  retryable 409, never 500).

## 6. Coupon integration

Redemption happens **only** inside the placement transaction
(`redeemCouponInSession`): re-validates window/minimum/limits from in-tx counts,
inserts the redemption row, increments `usedCount`, snapshots `couponRedemptionId`
on the order. Idempotent-replay check precedes redemption, so retries never
double-consume. Cancellation/expiry deletes the redemption and decrements
`usedCount` in the same transaction (release is idempotent). Rollback test:
coupon invalidated between apply and checkout → no order, no reservation, cart
intact, `usedCount` unchanged.

## 7. Database changes & indexes

New collections:
- `orders` — unique `{userId, idempotencyKey}`, unique `publicOrderNo`, indexes
  `{userId, createdAt:-1}`, `{status, createdAt:-1}`, `fulfilmentGroups.storeId`;
  embedded item/address/totals snapshots (integer poisha, `currency:"BDT"`),
  fulfilment groups per store (D5), `paymentExpiresAt`, `stockState`.
- `payments` — unique `tranId`, sparse-unique `valId`, indexes `{orderId, createdAt:-1}`,
  `{status, createdAt:-1}`, `{userId}`; amount poisha, safe gateway audit fields.
- `counters` — unique `name`; atomic `#FF-######` sequence via `$inc` upsert
  inside the placement transaction (aborts may burn numbers — gaps are fine).

Checkout transaction: idempotency → cart load → in-tx price/availability
resolution → coverage check (when configured) → coupon redemption → stock
moves → order create → cart clear. Any failure rolls back all of it.

## 8. SSLCommerz integration details

Verified 2026-12-23 against official developer docs (developer.sslcommerz.com):
- Initiate: `POST {sandbox.sslcommerz.com|securepay.sslcommerz.com}/gwprocess/v4/api.php`
  (form-urlencoded; `store_id`, `store_passwd`, decimal `total_amount`, `tran_id`,
  success/fail/cancel/ipn URLs, customer/shipping/product fields); success =
  `status=SUCCESS` + `GatewayPageURL`.
- Validation: `GET /validator/api/validationserverAPI.php?val_id&store_id&store_passwd&format=json`.
- IPN: form POST incl. `verify_key`/`verify_sign` (algorithm above), `risk_level`.
- Sandbox/live selected solely by `SSLCOMMERZ_SANDBOX`; 15s request timeouts;
  gateway errors surface as generic 500s (safe log fields only).
- Gateway minimum transaction is 10.00 BDT (docs) — below that the gateway
  rejects initiation and the attempt is marked `failed`; no workaround invented.

## 9. Environment variables (names only)

Existing, now consumed: `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`
(pair-validated at boot, empty = unset), `SSLCOMMERZ_SANDBOX`, `SERVER_URL`
(fallback `BETTER_AUTH_URL`) for callback/IPN URLs, `CLIENT_URL` for the return
redirect, `DELIVERY_FEE_STANDARD_POISHA` / `DELIVERY_FEE_EXPRESS_POISHA`
(null fee → excluded from totals, never invented; still unconfigured locally).
New: `ORDER_PAYMENT_EXPIRY_MINUTES` (default 30).

**Live sandbox verification: NOT performed.** Local `.env` ships **empty**
SSLCommerz store credentials with `SSLCOMMERZ_SANDBOX=false`, so neither sandbox
nor live calls were possible/safe to attempt; the brief forbids production
payments. All gateway behaviour above is covered by fake-client tests at the
integration boundary (project convention: CI never calls real providers).
Operator gate before any real test payment: provision sandbox store credentials,
set `SSLCOMMERZ_SANDBOX=true`, expose the IPN URL publicly, then run one
sandbox checkout end-to-end (initiate → pay → IPN → status fetch).

## 10. Test results (actual execution evidence)

Environment: live Atlas (sourced `.env`), `NODE_ENV=test`, process-local DNS
override (sandbox resolver limitation documented in prior phases); tests create
only synthetic suffixed records and delete exactly those in `after` (asserted
zero-residual for orders/payments/products/users; the shared `counters` row is
intentionally retained — deleting it would risk public-number collisions).

- Baseline before changes: **108/108 pass**.
- New unit `tests/unit/orders-payments.test.ts`: **15/15** — verify_sign
  accept/tamper/wrong-password, poisha↔taka exactness, tran-id, both state
  machines, IPN status mapping, checkout-validator tamper rejection (prices,
  totals, status, paymentStatus), BD phone.
- New integration `tests/integration/orders.test.ts`: **17/17** — COD checkout
  (server totals, commit, cart clear); tamper/bad-phone/missing-key 400s; empty
  cart 400; unavailable-line 409 rollback (no reservation, cart intact);
  server re-pricing after DB price change; 401/403/404 ownership gates;
  idempotent replay (same order, stock+coupon once); cancel releasing
  stock+coupon exactly once (2nd cancel 409); coupon-invalidation rollback;
  COD cancel restock; 6-way concurrent reservation (exactly 3 win); initiate +
  resume-same-tran; browser return is a no-op 302; valid IPN pays + commits
  exactly once, duplicate IPN no-op, paid order uncancelable (409); amount
  mismatch rejected then correct IPN succeeds; FAILED IPN → retry with new tran
  succeeds; HTTP invalid-signature IPN rejected unchanged; initiate guards.
- Full suite after changes: **140/140 pass** (108 pre-existing + 32 new),
  0 fail/shared skipped. One transient environmental note: with https production
  URLs from `.env`, Better Auth emits cross-site session cookies
  (`SameSite=None`) and a Phase-1 cookie-flag assertion fails; under the
  intended `.env.local` localhost config the full suite is green. Auth code was
  not modified by Phase 4.
- `npm run typecheck`: PASS · `npm run lint` (oxlint): PASS (0 warnings) ·
  `npm run build`: PASS (`dist/` regenerated incl. orders/payments/sslcommerz).

## 11. Known limitations

- No live gateway call made (credentials empty; see §9). IPN listener must be
  publicly reachable in the target environment for real payments.
- Manager/admin order surfaces (fulfilment transitions, admin order list,
  refunds) are Phases 6–7 by roadmap; groups/statuses are modelled for them now.
- Address book (`addressId`) arrives Phase 5; checkout accepts a validated
  inline address and snapshots it (billing mirrors shipping in pass 1).
- Delivery fees/zones remain product-unconfirmed: fee is `null` (excluded from
  totals) until env-configured; coverage enforced only when areas configured.
- COD stock commits at acceptance per business §2; COD collection marking at
  delivery (ledger row) lands with the manager fulfilment surface (Phase 6).
- A VALID IPN arriving after an order was customer-cancelled is rejected
  (conflict, alert logged) — funds captured at the gateway then need manual
  refund reconciliation (Phase 7 refund API); documented, not silently swallowed.
- Payment-expiry is lazy (checked on initiate/IPN), not a background sweep —
  deliberate for Vercel; stale `initiated` attempts are superseded by new trans.
- Known pre-existing issue (not Phase 4): a VALID IPN against an order whose
  reservation was manually disturbed aborts the payment transaction (alert
  logged); ops reconciliation required.

## 12. Git status before / after

Before (captured at inspection): branch `main` tracking `origin/main`; HEAD
`745a1e6`; 17 modified files + numerous untracked paths (Phases 0–3 work,
frontend work). All preserved — nothing reset, discarded, or committed.

After: identical pre-existing set intact (plus frontend/auth files and
`.env.local` that changed concurrently by the operator during the session —
not touched by this work). Phase 4 footprint: new `src/modules/orders/`,
`src/modules/payments/`, `src/integrations/sslcommerz/client.ts`,
`tests/unit/orders-payments.test.ts`, `tests/integration/orders.test.ts`, this
report; modified `src/config/env.ts`, `src/app.ts`, `src/modules/cart/cart.service.ts`,
`src/modules/coupons/coupons.service.ts`, `src/modules/router.ts`, `.env.example`,
`package.json`, `docs/API_SPECIFICATION.md`, `docs/DATABASE_ARCHITECTURE.md`
(all under already-untracked/modified paths except the two docs). No commit,
push, deploy, or history rewrite performed (per constraints).

## 13. Verdict

**PHASE 4 COMPLETE** — orders + SSLCommerz (sandbox-ready structure, fake-verified
end-to-end incl. IPN authority, idempotency, concurrency and rollback) implemented
per the existing architecture, 140/140 tests green, typecheck/lint/build clean.
Live sandbox payment remains an operator gate (provision sandbox credentials);
until then `POST /payments/initiate` correctly fails closed when unconfigured.
Stopping here — Phase 5 not started, awaiting operator review.
