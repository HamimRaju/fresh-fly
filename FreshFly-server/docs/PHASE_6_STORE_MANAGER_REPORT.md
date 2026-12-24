# Phase 6 — Store Manager Dashboard Report

**Scope:** `FreshFly-server` only. No frontend changes, deployment, commits, or `.env` edits. Integration cleanup is limited to uniquely generated test fixtures; no non-test data is targeted.
**Date:** 2026-12-24
**Verdict:** **PHASE 6 PARTIALLY COMPLETE** — implementation and local checks pass, but Atlas-backed integration verification is blocked by DNS resolution failure in this environment. Full suite was not run, per review instruction.

---

## 1. Implemented features

| Area | What was built |
|---|---|
| Manager products | Store-scoped search, category/status filters, detail, SKU, create/edit/archive, and bulk price/status updates. Direct stock writes have been removed from product update/bulk contracts. |
| Inventory | Paged inventory filters and low-stock indicator; reason-required signed stock adjustments with atomic bounds and transactional audit records; paged adjustment history. |
| Dashboard | Store-only product and fulfilment counts, Bangladesh-local daily order/value summary, and recognized revenue. |
| Orders | Paged store-group order list and sanitized store-level detail; sequential, idempotent fulfilment transitions on the manager's group only. |
| Reports | Bounded date reports and `/sales` alias, with order/value summaries, product performance, and inventory summary. |
| Transactions | Paged, read-only payment attempts associated with the manager's store; exposes only allocated store merchandise value, not gateway identifiers or full multi-store payment amounts. |
| Payment integration | A verified SSLCommerz IPN advances each initial fulfilment group from pending to confirmed in the same order transition. |

## 2. Endpoints

All paths are under `/api/v1`; all manager routes require an authenticated `store_manager` with an assigned store.

| Method | Path | Notes |
|---|---|---|
| GET | `/store-manager/dashboard` | Store-scoped metrics; unknown query keys are rejected. |
| GET/POST | `/store-manager/products` | Paged filtered list / create. SKU is optional and unique per store. |
| GET/PATCH/DELETE | `/store-manager/products/:id` | Own-store detail/edit/archive. Stock quantity cannot be edited here. |
| PATCH | `/store-manager/products/bulk` | Price/status only; stock is excluded. |
| GET | `/store-manager/inventory` | Paged filters: `q`, `category`, `status`, `lowStock`; active available quantity ≤ 5 is considered low. |
| POST | `/store-manager/inventory/:productId/adjustments` | `{delta,reason}`; atomic stock delta plus audit. |
| GET | `/store-manager/inventory/:productId/adjustments` | Paged audit history for an owned product. |
| GET | `/store-manager/orders` | Paged store-group orders, optional status and public-order-number search. |
| GET | `/store-manager/orders/:id` | Sanitized order detail containing only this store's items/group. |
| PATCH | `/store-manager/orders/:id/fulfilment` | Sequential `processing → out_for_delivery → delivered`; no payment fields accepted. |
| GET | `/store-manager/reports` and `/store-manager/sales` | Inclusive `from`/`to` dates (`YYYY-MM-DD`), max 366 days, interpreted in `Asia/Dhaka`. |
| GET | `/store-manager/transactions` | Bounded, paged payment-attempt read view; manager store is taken from the authenticated session. |

## 3. Security and consistency

- Each manager service resolves the assigned store from the authenticated principal and includes it in its database predicates/aggregations. Client-supplied store/owner selectors are rejected; individual cross-store detail/order/audit lookups return not-found, and a bulk request containing a foreign product is rejected before writes.
- Admin product/store permissions remain on their existing admin-only routes. Store managers cannot access admin routes.
- Strict request schemas reject extra privileged fields, including direct stock, payment, and store ownership changes. Bulk price/status changes validate all scoped records and commit atomically in one transaction. Write routes are rate-limited.
- Stock adjustment updates use a conditional atomic increment; quantities cannot go negative, exceed the configured ceiling, or fall below reserved stock. Product update and the append-only actor/store/product/delta/previous/new/reason audit row commit in one MongoDB transaction.
- Fulfilment uses a transaction and a conditional group update. Repeating the current status is idempotent; skipped/backward transitions and online fulfilment before verified payment are rejected. Fulfilment does not update payment status or the payment ledger.
- SSLCommerz payment remains controlled by the verified IPN flow; the IPN now confirms all initial fulfilment groups as it confirms the order.
- Transaction responses omit gateway transaction IDs, bank/card references, and the complete gateway amount for multi-store orders.

## 4. Reporting and revenue rules

- Business dates use `Asia/Dhaka` (UTC+06:00, no daylight-saving changes). Report date bounds are inclusive calendar days and limited to 366 days.
- Gross order value is the store's merchandise line subtotal before discounts; delivery fees are excluded. The summary includes placed orders even if pending or cancelled.
- Revenue is recognized for SSLCommerz only when the order is paid and has a paid, non-risk-held attempt with no refund-pending/refunded attempt. COD is recognized only for delivered orders whose payment status was independently marked paid.
- Order-level discounts are allocated proportionally by each store's merchandise subtotal using integer poisha half-up rounding. The transaction view reports this store allocation, not the full order/gateway amount.
- Low stock currently means an active product with available quantity (`stockQty - reservedQty`) at or below 5.

## 5. Database/API documentation changes

- Added optional `products.sku` and a partial unique `{storeId, sku}` index.
- Added `stockadjustments` with store/product/actor references, signed delta, previous/new quantity, reason, timestamps, and store-scoped history indexes.
- Added the store manager API contracts and Phase 6 business rules to `docs/API_SPECIFICATION.md`, `docs/DATABASE_ARCHITECTURE.md`, and `docs/BUSINESS_LOGIC_SPECIFICATION.md`; refreshed the root API/schema references.
- Registered the new Phase 6 unit and integration test files in `package.json`.

## 6. Tests and verification

| Check | Command | Result |
|---|---|---|
| Unit tests | `node --import tsx --test tests/unit/*.test.ts` | **90 / 90 pass** |
| Typecheck | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass |
| Build | `npm run build` | Pass |
| Focused Phase 6 Atlas integration (corrected bootstrap, first run) | `NODE_ENV=test MONGODB_DB_NAME=freshfly_test ... node --import tsx --import ./src/config/env.ts --test tests/integration/store-manager.test.ts` | **0 passed / 1 failed / 12 cancelled**; startup failed at `signup admin` with `querySrv ECONNREFUSED` resolving the Atlas SRV record |
| Focused Phase 6 Atlas integration (after teardown fix) | Same isolated command | **0 passed / 1 failed / 11 cancelled**; same Atlas DNS failure; test process exited and database clients closed |
| Full backend suite | `npm test` | Not run, as instructed |
| Diff whitespace | `git diff --check` | Pass |

The new integration suite covers assigned-store isolation, product filters/SKU, audited inventory changes and concurrency, reserved-stock protection, payment/IPN transitions, order-detail redaction, fulfilment idempotency/payment immutability, transaction scoping, Bangladesh-local summaries, and report/revenue calculations. It creates unique fixtures and has targeted cleanup/assertions for its created records.

The first invocation was incorrectly run without preloading the dotenv-backed environment parser before `tests/setup.ts`; the test bootstrap selected its local fallback. The corrected invocations preload `src/config/env.ts` so `.env.local`/`.env` are loaded first, force `MONGODB_DB_NAME=freshfly_test`, use test-only auth settings, and do not print the URI or credentials. The configured URI was checked in-memory only and classified as Atlas; the run failed resolving its SRV DNS record (`ECONNREFUSED`), before sign-up could create records.

The first corrected run's old teardown stopped at its first DB model connection failure and left the HTTP listener open, so the process had to be terminated after recording the failure. The Phase 6 integration `after` hook now closes the listener and DB connections in `finally` without swallowing the test failure; the rerun exited normally and logged that database connections closed. Both runs failed before any fixture was created. Thus **zero fixture records were created by these attempts**, but a zero-residual count query against Atlas could not be completed while DNS/DB access was unavailable.

Environment diagnosis: the OS resolver configuration exposed no nameserver entries through `scutil`; Node reported one configured resolver classified as loopback. Both the Atlas SRV lookup and a normal public A lookup failed with `ECONNREFUSED`; the OS hostname lookup returned `ENOTFOUND`. No approved alternate resolver/VPN configuration was available in this session, and no DNS/application settings were changed. Safe remediation is for the operator to restore the approved network/VPN DNS service or configure the approved resolver profile so normal A and SRV queries work, then rerun the documented isolated command.

## 7. Known limitations

1. There is no independent COD collection-authority endpoint/flow in this phase. Delivery alone remains unpaid and is not counted as COD revenue; a trusted collection process must mark it paid.
2. Low-stock threshold is currently a fixed 5 available units.
3. Dashboard/report aggregation is bounded to order creation dates; transaction date filters use payment-attempt creation dates.
4. No frontend integration or manager dashboard UI work was in scope.
5. In-memory rate limiting remains per process, as with the existing backend middleware.

## 8. Git and operational status

- The working tree was clean at the start of Phase 6 (`main` tracking `origin/main`).
- Phase 6 changes remain uncommitted in the existing repository. No commits, pushes, deploys, history rewrites, or `.env` modifications were made.
- Atlas integration fixtures are synthetic and uniquely named. Test cleanup is scoped to those fixtures; no broad or destructive database operation was performed.

## 9. Verdict

**PHASE 6 PARTIALLY COMPLETE.** Store isolation, transactional inventory adjustments, fulfilment guards, and revenue rules have passed code review; unit tests (90/90), typecheck, lint, build, and diff checks pass. Focused Atlas integration remains blocked by the environment's loopback DNS resolver refusing both A and SRV queries before fixture creation. The route/concurrency/revenue assertions and database residual-count query could not execute. The full backend suite was not run, as requested. Restore an approved DNS/VPN resolver and rerun the focused test before treating Phase 6 as complete. Remaining known product limitations are listed in §7. Stop for operator review; do not start Phase 7.
