# Sample Cart + SSLCommerz Sandbox Checkout Report

**Status:** Implemented; stopped for owner review. The requested Mongo-backed
integration run could not execute because no local MongoDB server was listening.
No deployment, commit, push, live payment, or production-data operation was
performed.

## What changed

- Added a server-side sample product allowlist in
  `src/modules/orders/demo-catalogue.ts`. Checkout accepts only its IDs and
  integer quantities; prices, stock ceilings, names, and snapshots come from
  the server. No sample `Product` documents are created.
- Extended `POST /api/v1/orders` for genuine-only, sample-only, and mixed carts.
  Sample lines are excluded from genuine inventory operations, coupon
  eligibility, store fulfilment groups, and genuine product reporting.
- Sample-only orders and payment attempts use `isTestData: true`,
  `demoCheckout: true`, and a unique `demo-checkout-<orderId>` batch ID. Mixed
  orders/payments remain genuine records, carry `demoCheckout: true`, and mark
  sample lines individually with the same batch ID.
- Mixed orders keep one server-verified payment for the full charge. Genuine
  subtotal and recognized total are stored separately and used by admin/store
  reporting so the sample portion does not inflate genuine merchandise or
  revenue metrics.
- Extended customer-owned order/payment visibility for checkout-created sample
  orders without exposing seeded test placeholders. Genuine reservation,
  payment verification, callback/IPN, retry, polling, cancel, expiry, and
  duplicate-settlement behavior remain on the existing lifecycle.
- Updated the cart, checkout, and confirmation views to distinguish sample
  lines, show server-priced checkout totals, require online payment for sample
  items, and preserve the signed-in customer’s server cart when combining it
  with browser-local sample items.
- Updated API, payment, and test-data documentation.

## Isolation and trust boundaries

| Checkout type | Order / payment classification | Genuine metrics | Inventory |
|---|---|---|---|
| Genuine-only | `isTestData: false`, `demoCheckout: false` | Existing totals | Existing reserve/commit/release |
| Sample-only | `isTestData: true`, `demoCheckout: true`, unique batch | Excluded | No genuine inventory access |
| Mixed | Order/payment `isTestData: false`, `demoCheckout: true`; each sample line `isTestData: true` | Genuine-only subtotal/revenue snapshots | Genuine lines only |

Sample lines require `SSLCOMMERZ_SANDBOX=true` and SSLCommerz payment. Browser
returns never establish payment success; existing server signature and
transaction validation remain mandatory. All automated gateway tests use mocks
and explicit disposable test credentials; no gateway request was sent.

## Verification

Passed:

- Server unit suite: **131 passed** (including strict sample-item validation
  and server allowlist checks).
- Focused client `orders-api` and demo-catalogue tests: **15 passed**.
- Server and client TypeScript typechecks, linters, and production builds.

Known/blocked:

- Full client Vitest run: **68 passed, 1 failed**. The pre-existing failure is
  `src/lib/__tests__/customer-data.test.ts` expecting
  `isValidBdPhone("01712345678")` to return true; that validator is outside this
  change.
- Server integration suite was run with `MONGODB_URI` explicitly set to
  `mongodb://127.0.0.1:27017/freshfly_test` and sandbox mode enabled. It could
  not connect (`ECONNREFUSED 127.0.0.1:27017`), so the Mongo-backed checkout,
  payment lifecycle, inventory, ownership, and analytics integration cases
  could not execute. No configured remote database was used.
- `FreshFly-client/package.json` has no `test` script; Vitest was run directly.

## Review boundary

No seed command was run. No local or remote payment gateway was contacted. No
production database, Vercel setting, deployment, commit, or push was changed.
The new Mongo-backed integration tests should be rerun against an explicitly
available disposable local test database before approval.
