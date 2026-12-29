# Production Test-Data Seeding — Implementation Report

**Status:** Implemented; production insertion not run.  
**Batch:** `freshfly-production-test-v1`.

## Delivered

- Added test markers to supported user, address, product, order snapshot,
  payment, coupon, redemption, review, and inventory-adjustment schemas, plus a
  shared classification helper.
- Added deterministic fixtures and insert-only planning with same-batch retry,
  occupied-ID/natural-key collision checks, and transaction-based apply.
- Added fail-closed option/environment/target guards. Dry-run is the default;
  production apply requires `NODE_ENV=production`, `--apply`,
  `--confirm-production-test-data`, and an exact `--confirm-target`.
- Seeder connections disable Mongoose auto-indexing so dry-run remains
  read-only in development/test as well as production.
- Isolated synthetic records from ordinary product/inventory, customer/order,
  payment callback, coupon, review, manager, AI/support, dashboard, report, and
  genuine revenue paths.
- Added the admin-only aggregate endpoint and Fresh Fly admin test-data page.
- Added unit and integration coverage. No dependency was added.

## Safety and scope notes

- There is no delete/reset command and the seeder contains no delete/update
  operations. Existing records without the explicit `isTestData: true` marker
  are treated as genuine.
- The production CLI was not invoked in apply mode. No live production insert,
  deployment, commit, or push was performed.
- SSLCommerz is not called. Payment fixtures are unpaid and unverified, use
  non-provider transaction placeholders, and are excluded from callback
  transaction lookup.
- There is no persisted delivery/tracking or order status-history model.
  Inventory-adjustment records do exist, but this batch intentionally does not
  write adjustment history.

## Verification

Latest completed checks:

| Check | Result |
| --- | --- |
| Server TypeScript typecheck | Pass |
| Server lint (`oxlint src tests`) | Pass |
| Server build (`tsc -p tsconfig.json`) | Pass |
| Server unit tests | 129 passed, 0 failed |
| Server integration tests | 144 passed, 2 failed |
| Client typecheck | Pass |
| Client lint | Pass |
| Client build (`next build`) | Pass |
| Client Vitest | 67 passed, 1 failed |

The focused admin integration file was rerun after final edits: 7 passed, 0
failed, including the synthetic-data isolation scenario.

The integration failures were:

1. `tests/integration/auth.test.ts`: expected `SameSite=Lax`, but the loaded
   local HTTPS URL configuration emits a different SameSite value.
2. `tests/integration/catalogue.test.ts`: a legacy test expects a generated
   slug to start with `alpha-tomato`; the current slug behavior does not match
   that assertion.

The Client Vitest failure is the existing
`src/lib/__tests__/customer-data.test.ts` phone-format assertion for
`isValidBdPhone("01712345678")`. These failures are outside the test-data
seeding changes. The new synthetic-data integration case passed, including
admin-only access, ordinary API/metrics exclusion, inventory/review preservation,
and rejection of a test transaction callback before gateway validation.
