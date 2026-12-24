# Payment Integration — SSLCommerz (Fresh Fly)

> **Proposed — not implemented.** No code/credentials in repo. All SSLCommerz secrets stay server-side (`FreshFly-server` env only); never expose store password/API keys to the frontend or logs.

## Flow
1. **Initiation:** `POST /payments/initiate {orderId}` (auth customer, own order). Server loads order, computes amount (never client-supplied), creates `payments` record (`initiated`, unique `tran_id`), calls SSLCommerz init API with server creds, returns redirect URL/payload to client.
2. **Success callback:** SSLCommerz posts back; server validates (amount/tran_id/signature-or-validation-API per SSLCommerz docs), marks payment `success` + order `paymentStatus=paid`, advances order status per rules.
3. **Fail callback:** mark payment `failed`, order stays unpaid; stock handling per business rule (restore if decremented).
4. **Cancel callback:** mark payment `cancelled`, order unpaid.
5. **IPN:** server-to-server notification treated as authoritative confirmation; reconcile with callback result.
6. **Redirect:** user lands on frontend success/fail/cancel page reflecting *server-verified* status (re-fetch order), not raw callback params.

## Transaction & status management
`tran_id` unique-indexed in `payments`; store gateway status, amount, currency, timestamps, sanitised callback metadata. Order ↔ payment statuses synchronised in one service transaction/guard.

## Duplicate callback protection
Idempotency: if `tran_id` already `success`, replay is a no-op (200). Status transitions only forward (`initiated → success|failed|cancelled`); never downgrade a paid payment on duplicate/late callbacks.

## Security
Server-side amount/order ownership check before initiation; validate every callback/IPN server-side; verify signature/validation API; HTTPS callbacks; secrets server-env only; no secret/raw-payload logging beyond sanitised metadata.

## Testing & configuration
- **Sandbox first:** sandbox store id/password + test amounts/cards; test success/fail/cancel/IPN + duplicate callbacks.
- **Production:** swap env URLs/creds server-side only; configure store's success/fail/cancel/IPN URLs to backend endpoints; verify CORS/frontend result pages on the production domain.

## Env vars (names only, server)
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_BASE_URL` (sandbox vs prod), callback/IPN base URL. Actual values never committed.
