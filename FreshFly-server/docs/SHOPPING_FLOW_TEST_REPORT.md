# FreshFly — Step 04 Shopping Flow Test Report

**Audit date:** 2026-12-25  
**Scope:** Customer shopping journey from authentication through order history, including SSLCommerz integration and responsive source review.  
**Overall result:** **BLOCKED — customer checkout is not production-ready**

## Executive summary

The implementation has a coherent server-authoritative flow: cart prices are resolved from MongoDB, checkout rejects client-supplied totals, order placement snapshots address/items/prices in a MongoDB transaction, and the browser return does not mark a payment as paid. Focused, isolated tests passed.

This was not a live end-to-end run. Mongo-backed integration tests were deliberately not run because they create and delete users, products, carts, and orders, while the configured database target could not be proven to be a disposable isolated database. No real customer, order, or payment activity was performed.

Production readiness is **NO-GO** until the shopping flow is verified in an authorized isolated environment and SSLCommerz sandbox configuration/callback behavior are proven. Additional launch concerns are documented below: missing currency is tolerated in gateway validation, unconfigured delivery coverage is not rejected by order placement, and checkout does not show the final delivery-inclusive amount before the customer places the order.

## Status by section

| Section | Status | Outcome |
|---|---|---|
| Authentication | **BLOCKED — E2E not run** | Registration/login and session handling are wired to Better Auth. Pure validation/RBAC tests passed; the Mongo-backed registration, session, logout, and protected-route scenarios were not executed. |
| Product browsing | **PASS — source/prior report evidence** | Product listing/detail routes and catalogue reads were reported working in Step 03. Product add-to-cart and stock enforcement are present in source and integration-test scenarios, but were not exercised in this audit. |
| Shopping cart | **BLOCKED — E2E not run** | Client API-contract tests and server pricing tests passed. Persistent cart mutations, refresh behavior, and guest merge were not exercised against a database. |
| Checkout | **BLOCKED — E2E not run** | Address and request validation, server pricing, and transactional order placement are present. No order was placed. Delivery coverage and final-price presentation need review. |
| SSLCommerz payment | **BLOCKED — sandbox not ready** | No gateway was contacted. Local server configuration has no merchant credentials and selects live-mode URLs (`SSLCOMMERZ_SANDBOX=false`). Fake-gateway integration scenarios were inspected but not run. |
| Order management | **BLOCKED — persistence not run** | Order snapshots, ownership checks, idempotency, confirmation, and history are implemented. MongoDB persistence and repeat-callback behavior were not exercised in this audit. |
| Responsive shopping experience | **PASS — static review only** | Mobile/tablet/desktop responsive structures are present. No browser viewport or visual interaction test was run. |

## Test method and safety

### Executed focused tests

Only isolated tests using pure logic or mocked fetch calls were run:

```text
# FreshFly-server
node --import tsx --test \
  tests/unit/orders-payments.test.ts \
  tests/unit/cart-pricing.test.ts
  26 passed, 0 failed

node --import tsx --test \
  tests/unit/authz.test.ts \
  tests/unit/env.test.ts
  21 passed, 0 failed

# FreshFly-client
./node_modules/.bin/vitest run \
  src/lib/__tests__/auth-validation.test.ts \
  src/lib/__tests__/cart-api.test.ts \
  src/lib/__tests__/orders-api.test.ts
  22 passed, 0 failed
```

These results verify helpers, schemas, price arithmetic, role guards, and client request construction—not HTTP behavior against MongoDB or a browser-rendered journey.

### Not run

- `tests/integration/auth.test.ts`, `cart.test.ts`, and `orders.test.ts` (or any other database-backed integration suite). Their source shows real application HTTP requests and fixture creation/deletion; the prior Step 04A report also describes Atlas-backed integration testing. Running them would write test records and cleanup operations against an unverified target.
- Browser automation, live API calls, production account access, database inspection, order creation, payment initiation, sandbox callbacks, seeds, or migrations.

The Step 03 report (`FreshFly-client/docs/FRONTEND_INTEGRATION_TEST_REPORT.md`) previously recorded successful read-only catalogue GET checks and route responses. Those are prior-step evidence only; no production requests were made for this Step 04 audit.

## 1. Authentication

**Status: BLOCKED — E2E not run**

### Source inspection

- Registration uses Better Auth email sign-up. The server forces new accounts to the customer role and rejects client-controlled role/store assignment (`FreshFly-client/src/components/auth/RegisterForm.tsx`, `FreshFly-server/src/integrations/better-auth/auth.ts`).
- Login uses Better Auth email sign-in, includes a “remember me” option, and returns to a sanitized callback URL (`FreshFly-client/src/components/auth/LoginForm.tsx`).
- Server sessions are database-backed, have a seven-day expiry with periodic refresh, and disable cookie caching. Secure deployments use `HttpOnly`, `Secure`, and `SameSite=None` cookies (`FreshFly-server/src/integrations/better-auth/auth.ts`).
- Customer cart/order/payment API routers require an authenticated customer. Checkout directs guests to login; order history displays a sign-in prompt. The server remains the authorization boundary (`FreshFly-client/src/views/CheckoutPage.tsx`, `FreshFly-client/src/views/CustomerOrdersPage.tsx`, `FreshFly-server/src/modules/orders/orders.routes.ts`, `cart/cart.routes.ts`, `payments/payments.routes.ts`).
- Customer logout calls Better Auth sign-out and returns the user to the home page (`FreshFly-client/src/components/customer/CustomerSidebar.tsx`).

### Scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Register a customer, then log in | **Not executed.** Integration test source defines real sign-up/sign-in cases; browser and database behavior remain unverified here. |
| Reload/persist a valid session | **Not executed.** Code uses the Better Auth session cookie and database-backed session; persistence across an actual browser reload was not observed. |
| Logout and reuse old session | **Not executed.** Integration test source checks that logout invalidates `/users/me`; no HTTP session was created in this audit. |
| Guest checkout/order-history access | **Code inspected.** Checkout presents a login action; orders API is customer-only. No unauthenticated HTTP request was made. |
| Customer-only route and role boundaries | **Unit tests passed.** `authz.test.ts` verifies role guards and ownership helpers. This is not a full session-backed route test. |

The existing integration auth test also contains registration anti-role-injection, bad-password, expired-session, logout, and protected-route cases. It was not run because it writes and deletes database records.

## 2. Product browsing and add-to-cart

**Status: PASS — source/prior report evidence; mutations not E2E-tested**

### Scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Open product listing/detail | **Prior Step 03 evidence.** The Step 03 report records HTTP 200 for `/`, `/shop`, and a valid product detail route, plus successful read-only catalogue API checks. No route was reopened in this audit. |
| Add an available product | **Source inspected; E2E not run.** Product detail submits product ID and quantity; the backend resolves the current product price and stock instead of trusting the browser (`ProductDetailPage.tsx`, `cart/cart.service.ts`). |
| Add or increase an out-of-stock item | **Source/test scenarios inspected; E2E not run.** Server cart mutations reject inactive, suspended-store, out-of-stock, and over-available quantities. Existing cart lines that become unavailable are flagged and remain removable. |
| Validate sale price/discount | **Source inspected; focused tests passed.** Money uses integer poisha; catalogue DTO mapping retains current/compare-at pricing, and server coupon/total calculation is authoritative. Cart pricing and discount-rounding tests passed. |

The existing cart integration test source includes stock-cap, out-of-stock, unavailable-product, and price-tampering scenarios, but those HTTP/database scenarios were not executed.

## 3. Shopping cart

**Status: BLOCKED — database-backed cart behavior not E2E-tested**

### Source inspection

- Signed-in customers load and mutate their cart through customer-scoped server endpoints; prices and totals are taken from the server cart DTO (`FreshFly-client/src/lib/cart-provider.tsx`, `FreshFly-server/src/modules/cart/cart.routes.ts`, `cart/cart.service.ts`).
- Cart items, quantities, and coupon code are persisted in the user’s MongoDB cart. Price and discount are recalculated on read. Quantity zero removes a line; separate remove and clear operations exist.
- Guest items are held **in memory only**. They are not written to local storage and do not persist across a page refresh/browser restart. On sign-in, eligible guest items are merged into the server cart, capped against stock, with conflicts reported. Legacy mock local-storage keys are deleted, not migrated.
- The client uses server-returned subtotal, discount, delivery fee, and total for signed-in customers. Guest totals are explicitly estimates from catalogue prices.

### Scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Increase/decrease quantity and remove line | **Client request-contract tests passed; server mutation E2E not run.** |
| Verify subtotal/discount arithmetic | **Focused server unit tests passed.** No database cart was built or priced. |
| Refresh signed-in cart | **Code inspection only.** Cart reloads from the account’s server cart; refresh persistence was not observed. |
| Refresh guest cart | **Code inspection only.** Guest cart is in-memory and is expected to be lost on refresh. |
| Sign in with guest items | **Code/test-source inspection only.** Merge is implemented with stock caps/conflict reporting; no actual account or merge was created. |

## 4. Checkout

**Status: BLOCKED — no checkout was submitted**

### Source and focused-test findings

- Checkout requires a customer session and at least one cart line. It validates recipient name, Bangladesh phone format, street, city, and postal-code length; server address schema validation is stricter and also bounds optional fields.
- Saved addresses are sent by ID and ownership-checked in the order transaction. Inline checkout sends exactly one address form. Server schemas reject client-supplied item prices, totals, payment status, and order status. Focused schema/payload tests passed.
- Server order placement re-resolves products/prices/availability, revalidates the coupon, computes integer-poisha totals, checks delivery configuration, reserves or commits stock, snapshots order details, and clears the cart inside a MongoDB transaction. A failure is intended to roll back all writes.
- Delivery fees can be null when unconfigured. The client has no public fee-quote endpoint; its checkout summary says “Calculated at checkout” and shows **Subtotal (excl. delivery)** before order placement. The final server amount appears only in the placed order/confirmation flow. The customer therefore cannot review a final delivery-inclusive payable amount before placing an online order.
- The local server environment had no standard/express delivery-fee variables or coverage-area variable set. Persistent admin delivery settings may override environment values; the production database/configuration was not inspected. If a fee is absent in the effective configuration, server totals exclude it rather than inventing one.

### Scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Valid and malformed inline address | **Schema tests passed; no UI form submitted.** |
| Saved-address ownership | **Code inspected; not exercised against database.** |
| Missing required checkout fields / invalid phone | **Server validator unit tests passed; client inline validation inspected.** |
| Delivery method, coupon, and final amount | **Server-side calculation inspected; no configured production fee or final payable amount was observed.** |
| Out-of-stock cart at submit | **Server returns a conflict and client blocks visibly unavailable lines; database flow not executed.** |

### Delivery coverage finding

`delivery.service.ts` documents unconfigured coverage as fail-closed. However, `orders.service.ts` rejects an uncovered address only inside `if (deliverySettings.coverageAreas.length > 0)`. With an empty effective coverage list, order placement skips the coverage rejection and can accept an address that the advisory coverage endpoint reports as unconfigured. The effective production delivery settings were not read, so whether this is active in production is **unverified**.

## 5. SSLCommerz payment

**Status: BLOCKED — sandbox not ready; no gateway contacted**

### Configuration readiness

The local server environment was checked read-only; only allowlisted mode/presence metadata was printed:

- `SSLCOMMERZ_SANDBOX=false`
- `SSLCOMMERZ_STORE_ID`: absent
- `SSLCOMMERZ_STORE_PASSWORD`: absent
- `SERVER_URL`: present

No credential values were read into the report. With no merchant credentials, payment initiation cannot run. If credentials are later added while mode remains `false`, `src/integrations/sslcommerz/client.ts` selects the live gateway host (`securepay.sslcommerz.com`), not sandbox. Production/Vercel environment values were not accessed or changed.

**Sandbox readiness: BLOCKED.** Before any authorized sandbox flow, provision sandbox credentials only in the backend test environment and explicitly set `SSLCOMMERZ_SANDBOX=true`. Do not test by initiating checkout against the present local mode.

### Callback and payment-integrity inspection

- Payment initiation is customer-only, verifies order ownership and `pending_payment` state, and derives amount/transaction ID from the stored order. Browser-supplied amount/status is not accepted.
- The browser return endpoint only resolves an order number and redirects to confirmation. The confirmation view fetches order status from the API; return query parameters are not treated as payment evidence.
- IPN processing checks the signature, finds the matching payment attempt, calls the server-to-server validation API for a `VALID` status, binds the returned transaction ID and exact poisha amount to the ledger attempt, then updates payment/order/stock in one transaction.
- A guarded payment status update and transaction are used to prevent duplicate successful IPNs from committing stock twice. The code returns a duplicate outcome for an already-paid attempt.
- Failure/cancel/expiry handling updates the attempt; normal failure/cancellation does not mark the order paid. Initiation after a failed attempt creates a new transaction ID. An expired order is lazily cancelled/released.
- Risk-level-1 payments are held from order settlement and logged for manual verification; they are not marked paid.

### Payment scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Initiate sandbox payment | **Blocked by absent credentials and live-mode selection; not attempted.** |
| Successful gateway payment/IPN | **Code and fake-gateway integration test source inspected; not executed.** |
| Failed payment and retry | **Code and fake-gateway test source inspected; not executed.** |
| Customer cancellation at gateway | **Return path is read-only by inspection. A separate cancellation callback E2E was not run; existing integration source does not establish a completed real gateway cancellation.** |
| Forged/tampered IPN | **Pure signature tests passed** for valid signatures and tampered fields. HTTP IPN rejection/state preservation test exists in the Mongo-backed integration suite but was not run. |
| Repeated success callback | **Transactional/guarded behavior and integration test source inspected; not executed.** |

### Payment finding — currency may be omitted

In `FreshFly-server/src/modules/payments/payments.service.ts`, validation currently treats a missing validation-response currency as acceptable:

```ts
const currencyOk = !validation.currency || validation.currency.toUpperCase() === "BDT";
```

The subsequent mismatch guard rejects a non-BDT currency but does not require the validation response to contain currency. This is weaker than strict currency binding and should be reviewed before production settlement. No fix was made.

## 6. Order creation, persistence, confirmation, and history

**Status: BLOCKED — database persistence not exercised**

### Source inspection

- A placed order snapshots product/store IDs, item names/units, quantities, prices, address, coupon, delivery method, payment method, and totals. Amounts are integer poisha.
- Order creation is transactional with stock reservation/commit, coupon redemption, order insert, and cart clear. It has both an in-transaction idempotency recheck and a unique `(userId, idempotencyKey)` index; duplicate submissions are intended to return the same order.
- Order list/detail queries are scoped to the signed-in customer. Confirmation and history render DTO state returned by the server, not browser-supplied payment status.
- Online orders begin `pending_payment`/`unpaid`; COD orders begin `confirmed`/`unpaid`. Only verified IPN settles SSLCommerz orders as paid. Paid orders cannot be customer-cancelled.
- The existing `tests/integration/orders.test.ts` contains scenarios for COD placement, server totals, stock/cart effects, validation, ownership, idempotency, rollback, fake-gateway success/failure, and duplicate callback behavior. The test file performs fixture writes and cleanup and was **not run**.

### Scenarios and outcomes

| Scenario | Outcome |
|---|---|
| Persist an order and inspect order items/address/payment status | **Not executed.** Transaction/model code inspected only. |
| Confirmation and customer history | **Not executed in browser/API.** Client API wiring and owner-scoped routes inspected. |
| Duplicate checkout submission | **Not executed.** Unique index, transaction recheck, and integration test source inspected. |
| Repeated callback/stock settlement | **Not executed.** Guarded transactional update and integration test source inspected. |
| Cross-customer order access | **Not executed in this audit.** Service query includes the current user ID; integration test source asserts foreign orders return 404. |

## 7. Responsive shopping experience

**Status: PASS — static source review only**

- Product detail stacks on narrow screens, uses a two-column layout at large widths, and provides a fixed mobile add-to-cart bar.
- Cart and checkout use single-column mobile layouts and expand into multi-column desktop layouts. The cart quantity controls and remove action remain separate.
- Checkout’s order summary is sticky only at large breakpoints. Customer order filters scroll horizontally on mobile; order cards stack and expand into a two-column detail view at wider sizes.
- Static review found no obvious structural blocker. No actual mobile/tablet/desktop browser render, keyboard interaction, or visual overflow test was performed.

## Findings and blockers

| ID | Severity | Finding | Affected files/config |
|---|---|---|---|
| SF-01 | **Release blocker** | Local SSLCommerz sandbox cannot be used: credentials are absent and mode is `false`, which selects the live gateway host if credentials are added without changing mode. Production gateway configuration and callback reachability remain unverified. | `FreshFly-server/src/config/env.ts`, `FreshFly-server/src/integrations/sslcommerz/client.ts`, backend environment configuration |
| SF-02 | **Financial-integrity concern** | SSLCommerz server validation accepts a missing currency field rather than requiring `BDT`. | `FreshFly-server/src/modules/payments/payments.service.ts` |
| SF-03 | **Checkout transparency concern** | Customer sees subtotal excluding delivery and “Calculated at checkout”; no final delivery-inclusive total is displayed before placing the order. The order total is only available after server placement. | `FreshFly-client/src/views/CheckoutPage.tsx`, `FreshFly-client/src/lib/orders-api.ts`; no public delivery quote endpoint |
| SF-04 | **Fulfilment/configuration concern** | Empty effective coverage areas skip the order-placement coverage rejection, despite the coverage service documenting fail-closed behavior. Production DB override was not inspected. | `FreshFly-server/src/modules/orders/orders.service.ts`, `FreshFly-server/src/modules/delivery/delivery.service.ts`, delivery configuration |
| SF-05 | **Verification blocker** | Registration, persistence, checkout, MongoDB writes, order history, and fake-gateway HTTP flows remain unverified by execution because integration tests mutate a database target not proven isolated. | `FreshFly-server/tests/integration/auth.test.ts`, `cart.test.ts`, `orders.test.ts`; configured MongoDB target |
| SF-06 | **Verification blocker** | Responsive layout is source-reviewed only; client-side rendering and mobile interactions were not browser-tested. | `FreshFly-client/src/views/ProductDetailPage.tsx`, `CartPage.tsx`, `CheckoutPage.tsx`, `CustomerOrdersPage.tsx` |

No application-code fix was attempted. Any remediation requires owner approval.

## Final recommendation

**NO-GO for production customer checkout/order placement at this time, including online payment.**

Before enabling production payments, use an explicitly isolated staging database and sandbox credentials to test registration/login/logout, server cart persistence and guest merge, checkout/order persistence, the successful/failed/cancelled payment paths, invalid and repeated callbacks, and order history. Confirm effective delivery fee and coverage settings; ensure coverage fails closed when unconfigured; review strict currency validation; and make the payable amount clear before the customer commits to placement/payment. Only after sandbox verification should live credentials and mode be handled as a separate approved launch activity.

## Audit integrity

- Executed only focused server unit tests and client mocked/API-contract tests listed above.
- Did not run integration tests, browser automation, live API requests, seeds, or migrations.
- Created no customer accounts or orders; did not access or modify production MongoDB records.
- Initiated no payment and contacted no SSLCommerz endpoint.
- Did not change application code, payment configuration, environment variables, or production settings.
- The only intended addition from this audit is `FreshFly-server/docs/SHOPPING_FLOW_TEST_REPORT.md`.
