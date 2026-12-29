# SSLCommerz Hosted Checkout Integration Report

**Status:** Implemented for sandbox use; operator credential setup and sandbox end-to-end testing are intentionally pending. Live mode, deployment, and real payments are out of scope and disabled.

## Summary

Fresh Fly's existing order ledger, integer-poisha pricing, inventory reservation/commit/release, and MongoDB transaction model remain authoritative. SSLCommerz does not create a parallel order system. The server creates the order and determines the amount; the customer reviews that persisted total on the confirmation page before starting hosted checkout.

The code uses hard-coded SSLCommerz sandbox hosts. `SSLCOMMERZ_SANDBOX` defaults to `true`; setting it to `false` disables the client rather than switching to live. Store ID and password remain blank in `FreshFly-server/.env.example`. Automated checks used disposable dummy values and fake clients; no real merchant credentials or live gateway requests were used.

The customer checkout also supports the client-only sample catalogue. `POST /orders` may include sample product IDs and quantities; only the backend allowlist supplies prices and quantities. Demo-only checkouts and their payment attempts are marked `isTestData: true` with a per-order batch ID. Mixed checkouts use one server-verified payment, mark sample lines individually, and track genuine-only subtotal/revenue separately. Sample lines never create Product documents, reserve inventory, or enter store fulfilment. Demo checkout is rejected unless payment is SSLCommerz and `SSLCOMMERZ_SANDBOX=true`.

## Implemented components

- `src/integrations/sslcommerz/client.ts`
  - Sandbox-only hosted-session initiation and transaction validation.
  - Integer poisha ↔ taka-string conversion, timeouts, safe error logging, and strict HTTPS sandbox checkout-origin validation.
  - Paired server credentials; no provider payload, secret, or card number is logged or returned.
- `src/modules/payments/payments.service.ts`
  - Order-owner checks and server-derived amount/currency.
  - One active attempt per order; retries after terminal failed/cancelled attempts receive a new transaction ID.
  - Signature + exact transaction/amount/currency checks for IPN; independent provider validation before a success return or IPN can settle.
  - Guarded, transactional payment/order/inventory transitions; duplicate callbacks do not commit inventory twice.
  - Safe customer-owned status and attempt-history DTOs.
  - Failed/cancelled attempts remain retryable while the reservation is live. Cancellation/expiry release reservation and coupon redemption transactionally.
- `src/modules/payments/payments.routes.ts`
  - Authenticated/rate-limited initiation, retry, status, and attempt-history endpoints.
  - Public success/fail/cancel return endpoints, legacy read-only return route, and IPN endpoint.
  - Provider return query parameters only trigger a status refresh; the client reads verified status from the authenticated API.
- `src/modules/orders/`
  - The existing order has an active-attempt reference and payment expiry; order cancellation and expiry close an active attempt and release reserved stock/coupon use.
- Client checkout/confirmation
  - Online checkout first creates the server-priced order and displays its final total before hosted checkout.
  - Payment status is polled after a provider return and “paid” is displayed only from the server order state.
  - Allowlisted sample-only and mixed carts can use the same sandbox payment lifecycle; the client sends only IDs/quantities and labels sample lines and orders.
- Mixed-order accounting
  - Genuine stock reservations, commits, releases, fulfilment groups, and store reports use genuine lines only.
  - Platform reports use `genuineSubtotalPoisha` / `genuineTotalPoisha`; demo-only orders/payments remain test data and are excluded from genuine metrics.

## API contract

All paths below are under `/api/v1`.

| Method and path | Access | Behavior |
|---|---|---|
| `POST /payments/initiate` `{ orderId }` | Authenticated customer, own order | Starts or resumes the active hosted session. The server derives amount/currency. |
| `POST /payments/retry/:orderId` | Authenticated customer, own order | Resumes the current session or starts a new attempt after a terminal attempt. |
| `GET /payments/orders/:orderId/status` | Authenticated customer, own order | Returns order/payment status and safe latest-attempt summary. |
| `GET /payments/orders/:orderId` | Authenticated customer, own order | Returns safe attempt history; omits hosted URL and provider validation references. |
| `POST /payments/success` (provider form) | Public provider return | Validates the transaction with the provider before settlement. |
| `POST /payments/fail`, `/payments/cancel` | Public provider return | State changes require signed, amount/currency/transaction-matched provider data; unsigned browser returns are display-only. |
| `POST /payments/ipn` | Public provider IPN | Verifies signature and provider validation, then settles atomically. |
| `GET|POST /payments/return` | Public legacy callback | Read-only redirect for previously configured URLs. |

`POST /orders` may additionally include `demoItems: [{ productId, quantity }]`. The field is strict and does not accept a client price. IDs must match the backend allowlist; demo lines are sandbox SSLCommerz-only. In mixed orders, the payment amount is the full combined order amount, while reports count only the genuine portion.

Browser returns redirect to the client confirmation page with a public order number only; IPN responds to the provider. That order number is not authorization: the confirmation and payment-status APIs still enforce the signed-in customer's ownership.

## State and consistency rules

1. Order placement snapshots the server-priced cart and reserves inventory. SSLCommerz orders begin `pending_payment` / `unpaid`.
2. Payment initiation stores a unique `tranId` and one active attempt, then requests a sandbox hosted session. A concurrent initiation cannot create a second active attempt.
3. A verified success must match the persisted transaction ID, amount in poisha, and BDT currency. A provider validation response must also match its `val_id`, transaction, amount, and currency.
4. Payment `paid`, order `confirmed`, and stock reservation commit occur in one MongoDB transaction. Duplicate or concurrent callbacks are guarded and idempotent.
5. Verified failed/cancelled attempts do not mark the order paid and do not release stock immediately; the customer can retry while the order reservation is valid. Customer cancellation or lazy payment expiry releases stock and coupon use.
6. A risk-level hold is not shown as paid and blocks a customer retry; it requires operational review. A verified late charge for a no-longer-payable order is logged for reconciliation rather than silently confirming the order.
7. Demo lines carry `isTestData: true` and a unique order batch ID. They bypass every stock move and store fulfilment group. Demo-only orders/payments are test records; mixed orders/payments remain genuine records with sample lines isolated, and reporting uses genuine-only monetary snapshots.

## Environment and operator checklist

`FreshFly-server/.env.example` has blank provider credentials and sandbox mode enabled. Keep credentials in the backend secret store only; never use `NEXT_PUBLIC_*`.

Before any authorized sandbox run, an operator must:

1. Configure sandbox Store ID/password in a local or backend-only secret store; leave `SSLCOMMERZ_SANDBOX=true`.
2. Set `SERVER_URL` to the public HTTPS backend origin and `CLIENT_URL` to the exact HTTPS frontend origin.
3. Confirm the MongoDB deployment supports transactions and apply the index/data migration below.
4. Configure the provider's return and IPN URLs to the `/api/v1/payments/{success,fail,cancel,ipn}` endpoints.
5. Run a sandbox-only transaction and verify provider callback/IPN delivery, status polling, duplicate delivery, cancellation, and retry.

No credential setup, public callback exposure, deployment change, sandbox transaction, or real payment was performed for this report. Automated order/payment tests use a fake SSLCommerz client and do not send gateway requests.

## Database/index migration — not run

The schema adds `orders.activePaymentAttemptId` and a partial unique index on `payments.orderId` where `status: "initiated"`. Before deployment:

- Inspect existing initiated attempts. For each order, either map the one legitimate active attempt to `activePaymentAttemptId` or close/reconcile stale/duplicate attempts. Do not blindly choose among multiple sessions.
- Check for duplicate non-null `payments.valId` values.
- The previous sparse unique `payments.valId_1` index must be replaced with the new unique partial index that applies only when `valId` is a string. Because the schema stores `null` for unset values, the partial index avoids treating every null as a unique provider validation ID. Plan and verify the index drop/recreate against a non-production copy first.
- Confirm generated index names/options and application startup after migration. No database indexes or production records were changed here.

## Verification

Current implementation checks, test results, environment limits, and the final review boundary are recorded in `CART_SSLCOMMERZ_CHECKOUT_REPORT.md`.

## Provider documentation limitation

The SSLCommerz documentation endpoint returned HTTP 403 during this work and web search was unavailable. The endpoint paths and form/validation field mapping were exercised with mocked HTTP responses and are consistent with the integration interface already present in the repository, but current provider documentation and dashboard configuration must be independently checked during the authorized sandbox setup. This report does not claim a successful provider end-to-end verification.
