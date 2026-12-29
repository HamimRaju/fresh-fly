# SSLCommerz Hosted Checkout — Fresh Fly

**Implementation status:** sandbox-only backend integration implemented; sandbox credentials and end-to-end sandbox verification remain a separate operator-approved phase. Live mode is disabled in this implementation.

## Architecture

- Checkout first places the existing server-priced order using `POST /api/v1/orders`. SSLCommerz orders reserve inventory and remain `pending_payment`.
- The confirmation page displays the final server-calculated total. The customer starts hosted checkout through `POST /api/v1/payments/retry/:orderId`; the backend loads their own order, derives the BDT amount, creates one active attempt, and returns the SSLCommerz `GatewayPageURL`.
- Provider success/fail/cancel callbacks and IPN are handled on the backend, without relying on a customer browser session. Success and IPN data are independently verified before settlement. An unsigned failure/cancel browser return never changes payment state.
- The confirmation page fetches the authenticated payment status and displays “paid” only when the server has committed a validated transaction. Browser query parameters are refresh hints only.

## Payment lifecycle and inventory

`pending_payment/unpaid + stock reserved → confirmed/paid + stock committed` happens in one MongoDB transaction after the SSLCommerz validation API confirms matching transaction ID, amount, and BDT currency.

Verified failed/cancelled/expired attempts stay on the payment ledger and leave the order unpaid/retryable while its reservation remains active. A customer order cancellation or payment-window expiry releases the stock reservation and coupon redemption transactionally. A late verified charge for an order that is no longer awaiting that attempt is held for operational reconciliation; it is never silently treated as a paid order.

Every attempt has a unique `tran_id`; an order can have many historical attempts but only one `initiated` attempt. Duplicate notifications cannot commit inventory twice. Raw provider payloads, card numbers, and gateway credentials are not stored.

## API

| Endpoint | Access | Use |
|---|---|---|
| `POST /api/v1/payments/initiate` `{orderId}` | Customer, own order | Start/reuse hosted checkout session |
| `POST /api/v1/payments/retry/:orderId` | Customer, own order | Retry a failed/cancelled attempt |
| `GET /api/v1/payments/orders/:orderId/status` | Customer, own order | Poll safe verified status |
| `GET /api/v1/payments/orders/:orderId` | Customer, own order | Read safe attempt history |
| `POST /api/v1/payments/success` | Public provider return | Independently validate a successful return |
| `POST /api/v1/payments/fail` | Public provider return | Display-only unless a matching provider signature is present |
| `POST /api/v1/payments/cancel` | Public provider return | Display-only unless a matching provider signature is present |
| `POST /api/v1/payments/ipn` | Public provider IPN | Verify provider signature and validation API, then reconcile |

Browser return callbacks redirect to the configured client confirmation page; IPN responds to the provider. The client must use the authenticated status endpoint and must not trust callback query parameters.

## Environment and operator gate

Server-only variables (never use a `NEXT_PUBLIC_` prefix):

```dotenv
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
SSLCOMMERZ_SANDBOX=true
SERVER_URL=
CLIENT_URL=
```

Keep `SSLCOMMERZ_SANDBOX=true`. Empty credentials are deliberate until the separate guided configuration phase. Missing credentials fail closed. `SSLCOMMERZ_SANDBOX=false` disables SSLCommerz in this implementation and does not select live endpoints.

Before any sandbox test, the operator must configure sandbox credentials in the backend secret store, set public HTTPS callback URLs, confirm MongoDB transaction support and the required indexes, then perform a sandbox-only transaction. No sandbox credentials or successful end-to-end sandbox transaction are present in this implementation report.

See [`FreshFly-server/docs/SSLCOMMERZ_INTEGRATION_REPORT.md`](../FreshFly-server/docs/SSLCOMMERZ_INTEGRATION_REPORT.md) for detailed endpoints, state handling, tests, limitations, and configuration checklist.
