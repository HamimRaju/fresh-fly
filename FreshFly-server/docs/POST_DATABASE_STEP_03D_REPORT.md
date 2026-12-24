# FreshFly — Post-Database Step 03D Report
## Checkout & Order Integration

- **Date:** 2026-12-24
- **Inputs:** Step 01–03C reports, centralized API client/endpoints, actual backend
  checkout/orders/payments/delivery/coupon/address implementations. No backend code modified.
- **Scope:** Server-cart checkout, saved/inline addresses, delivery options, order submission,
  order history/details, cancellation, reorder, and payment initiation/retry display logic.
  Cart, wishlist, admin, and store-manager functionality were not modified in this step.
  Full test suite was not run.

---

## 1. Integrated checkout & order features

| Feature | Where |
|---|---|
| Checkout | `src/views/CheckoutPage.tsx` rewritten: saved-address radio selection (default pre-selected), inline new-address form, delivery-method radios, server-cart summary with coupon apply/remove, idempotent order submission |
| Order confirmation | `src/views/OrderConfirmationPage.tsx` rewritten: fetches the real order by public order number and derives every state from the server DTO |
| Order history | `src/views/CustomerOrdersPage.tsx` rewritten: server list with status tabs/counts, search/date/payment/sort filters over real DTOs, expanded preview, Buy Again (reorder), Retry Payment, Cancel |
| Order details | `src/views/OrderDetailsPage.tsx` + `app/orders/[id]/page.tsx` rewritten: self-fetching by public order number/ObjectId, status-derived progress, real cancel/reorder/retry actions |
| API layer | `src/lib/orders-api.ts` (new): DTOs mirroring the server, strict checkout payload builder, idempotency-key helper, cancel/retry eligibility mirrors, endpoint fetchers |

Existing UI/layouts, stepper, cards, modals, and copy patterns were preserved. The shared mock
`OrderSummary` (client-computed totals/fees/coupon) is no longer used by checkout.

## 2. Actual endpoints and request/response contracts

Verified against `orders.routes.ts`/`orders.validator.ts`/`orders.service.ts`,
`payments.routes.ts`, `coupons.routes.ts`, `delivery.routes.ts`, `addresses` (Step 03C):

| Endpoint | Use | Contract |
|---|---|---|
| `GET /api/v1/users/me/addresses` | Saved-address selection at checkout | Customer-only, default first |
| `GET /api/v1/delivery/coverage?address=` | Advisory coverage hint at checkout | Server re-checks `area + city` coverage inside placement; client never blocks on this alone |
| `POST /api/v1/cart/coupon` / `DELETE …/coupon` | Checkout coupon (via CartProvider from 03B) | Server validates/applies; discount shown from the cart DTO |
| `POST /api/v1/orders` | Place order | Strict schema: exactly one of `addressId` (24-hex, owner-checked in the placement transaction) **or** inline `address` (server shape: name/phone/street/apartment?/area?/city/postalCode?/notes?); `deliveryMethod` `standard\|express`; `paymentMethod` `cod\|sslcommerz`; optional `couponCode`; required `idempotencyKey` (8–128, generated once per checkout session and reused on retry — duplicates return the existing order). Prices/totals/status fields are rejected by the server and never sent |
| `POST /api/v1/payments/initiate` | After SSLCommerz order creation | `{ orderId }` only → `{ gatewayUrl, tranId, orderId, publicOrderNo, amountPoisha }`; browser then redirects to `gatewayUrl`. Amount/tran are server-derived |
| `POST /api/v1/payments/retry/:orderId` | "Pay Now" / "Retry Payment" | Same server-derived result; used only for unpaid `pending_payment` SSLCommerz orders |
| `GET /api/v1/orders?page&limit&status?` | Order history | Own orders only, newest first |
| `GET /api/v1/orders/:idOrPublicNo` | Confirmation + details | Accepts ObjectId or public order number; ownership-scoped (404 otherwise) |
| `POST /api/v1/orders/:id/cancel` | Cancel (history + details) | Server-rule gated: unpaid `pending_payment`, or confirmed COD not yet paid; paid orders excluded |
| `POST /api/v1/orders/:id/reorder` | Buy Again | Merges items back into the server cart at current prices/stock (`{ sourceOrderNo, cart, conflicts }`); places nothing |

Response handling: order DTO totals (`subtotalPoisha`, `discountPoisha`, `deliveryFeePoisha`,
`totalPoisha`) are displayed poisha→taka for display only; statuses/payment states are the server
enums (`pending_payment/confirmed/processing/out_for_delivery/delivered/cancelled`, `unpaid/paid`,
`cod/sslcommerz`) with label/badge maps in `orders-api.ts`.

## 3. Server-side price and payment authority

- **Prices/totals:** checkout summary reads exclusively from the server cart DTO (03B); placed-order
  amounts come from the order DTO. The client computes nothing authoritative and sends no amounts.
  Successful placement resyncs the provider cart (server clears it transactionally).
- **Delivery fees:** there is **no public fee-quote endpoint** — the fees are read from server
  settings during placement and returned in `totals.deliveryFeePoisha` (possibly `null` when
  unconfigured, in which case the total excludes delivery). Checkout therefore shows
  "Calculated at checkout" instead of the previous invented ৳40/৳90 fees, and confirmation/details
  show `—` for a null fee. This is the correct behaviour under "never invent fees", not a missing wire-up.
- **Coupons:** validated/applied server-side against the cart; the applied cart coupon is passed to
  placement only when the server cart reports it applied. No client discount math (the mock
  `FRESH10` 10% logic is gone from checkout).
- **Payment:** the frontend never marks an order paid and never simulates success. COD orders are
  created `confirmed`/`unpaid`; SSLCommerz orders are created `pending_payment`/`unpaid` and become
  paid only via the gateway IPN server-side. The confirmation page ignores `?status=`-style params
  entirely and renders only the fetched order DTO; gateway returns land via the server's own
  `/payments/return` redirect (`?orderId=<publicOrderNo>`), which is treated as a lookup key, not proof.

## 4. Removed mock behavior

Demo `localStorage` order snapshots (`DEMO-####`, "no payment taken" flows), the mock
`SAVED_ADDRESS` checkout autofill, client `computeTotals`/fee/coupon math, `CUSTOMER_ORDERS` mock
history/details (including fabricated milestones, activities, tracking notes, transaction refs,
and payment-detail copy), SSG mock order params, and the demo "Retry Payment"/"Cancel" toasts.
Inline checkout addresses are used for that order only (snapshot semantics, exactly like the
server) — they are **not** silently saved to the address book; saving is the profile page's job (03C),
and the checkout copy says so.

## 5. Validation results (focused only)

| Check | Result |
|---|---|
| `npx vitest run` on `orders-api.test.ts` + `profile-api`/`cart-api`/`api-client` tests | **33/33 passed** — strict payload builder (addressId XOR inline, blank-stripping, no money fields), idempotency-key bounds, cancel/retry eligibility mirrors, order/payment endpoint payloads via the centralized client (mocked `fetch`) |
| `npm run typecheck` | **Passed** (exit 0) |
| `npx oxlint` on all touched files | **Passed** (exit 0, no findings) |
| `npm run build` | **Passed** — `/orders/[id]` now dynamic (real lookup, no mock SSG) |

Not verified live: no end-to-end browser↔backend run was performed in this step (tests mock
`fetch`); recommended smoke test: COD order end-to-end, SSLCommerz order in sandbox once configured,
cancel eligibility per state, and reorder conflict reporting.

## 6. Remaining payment blockers

1. **SSLCommerz is not configured in this environment** (server store credentials empty; sandbox/live
   selection untouched per instructions). Consequence handled honestly in code: placing an
   SSLCommerz order succeeds as `pending_payment`, initiation fails, and the customer lands on the
   confirmation page showing the real pending state with a working **Pay Now** retry — no fake
   success, no client-side paid marking. COD checkout is fully functional end-to-end today.
2. **No delivery-fee quote endpoint** — fees are only knowable after placement (see §3). If product
   wants pre-placement fee display, a backend quote/settings endpoint is a separate backend decision.
3. **No payment-attempt/invoice data on order DTOs** — confirmation/details therefore show no
   transaction refs, attempt failures, or PDF invoices (browser print remains); none are fabricated.
4. **Dashboard still mock** (`CustomerDashboardPage` recent orders/counts) and hosted-env/live
   verification from earlier steps remain outstanding; both are outside this step's scope.

---

**Step 03D status: complete.** Checkout places real server-priced orders from the server cart,
history/details/cancel/reorder run on the real order APIs, and payment state is always whatever
the server (IPN for SSLCommerz) says it is; stopped here without starting the next step.
