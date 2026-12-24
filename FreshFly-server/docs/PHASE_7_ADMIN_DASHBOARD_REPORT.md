# Phase 7 — Admin Dashboard APIs Report

**Scope:** Backend only. No frontend, `.env`, deployment, commit, push, or destructive database operation.
**Date:** 2026-12-24
**Verdict:** **PHASE 7 PARTIALLY COMPLETE** — implementation and local verification pass; Atlas integration verification and the full suite are blocked by environment DNS refusal.

## 1. Implemented

- Admin overview with user/store/product/order counts, active coupons, recognized revenue in BDT poisha, and pending store/product/order/payment-risk tasks.
- Paginated user search/filter/detail with a whitelist DTO; strict role/status changes; self-change denied; last-active-admin changes serialized; suspensions revoke sessions and suspended accounts are denied by API auth.
- Store create and profile update; approve/reject/activate/deactivate through guarded status changes; manager assign/unassign. Assignment enforces one store per manager and commits the user/store changes with its audit record.
- Existing category, product and coupon management services now perform persisted-admin checks and audit sensitive writes. Admin review listing/deletion reuses the reviews service and recalculates product ratings transactionally.
- Cross-store order and payment-attempt read views. Order status transitions are canonical and guarded; payment status and ledger are not writable through admin oversight.
- Persisted delivery fee/coverage configuration overrides server env defaults and is consumed by checkout and the public coverage check.
- Bounded date reports for sales, revenue, orders, users, stores and products; inclusive `Asia/Dhaka` dates, maximum 366 days.
- Append-only admin audit logs with paginated filters and safe change metadata.

## 2. Endpoints

All paths below are under `/api/v1`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/dashboard` | Platform counts, recognized revenue, pending tasks |
| GET | `/admin/users` | Paginated search/filter by role and status |
| GET | `/admin/users/:id` | Safe user detail |
| PATCH | `/admin/users/:id` | `{role?,status?}`; strict fields, no self-change or last-active-admin lockout |
| GET/POST | `/admin/stores` | List/create; created stores start pending |
| PATCH | `/admin/stores/:id` | Profile update, approve/reject, activate/deactivate, assign/unassign manager |
| GET/POST/PATCH/DELETE | `/admin/categories` | Existing category management, now service-authorized and audited |
| GET/PATCH | `/admin/products` and `/admin/products/:id` | Existing cross-store catalogue moderation |
| GET/DELETE | `/admin/reviews` and `/admin/reviews/:id` | Moderation queue and review deletion |
| GET/POST/PATCH/DELETE | `/admin/coupons` | Existing coupon management, now service-authorized and audited |
| GET | `/admin/orders` | Paged cross-store order list |
| GET | `/admin/orders/:id` | Cross-store order detail and safe payment-attempt summary |
| PATCH | `/admin/orders/:id/status` | Guarded canonical order transition |
| GET | `/admin/payments` | Paged, read-only payment attempts |
| GET/PATCH | `/admin/delivery-config` | Read/update standard and express fees (poisha) and coverage areas |
| GET | `/admin/reports/{sales\|revenue\|orders\|users\|stores\|products}?from=YYYY-MM-DD&to=YYYY-MM-DD` | Bounded daily reports |
| GET | `/admin/audit-logs` | Paged, filterable admin activity history |

Store status transitions include `pending → verified|rejected|suspended`, `rejected → pending`, and `verified ↔ suspended`. Activation is the verified status; `isOpen` remains the separate day-to-day storefront toggle.

## 3. Authorization and invariants

- Every admin router requires `authenticate`, `requireAuth`, and `requireAdmin`. Admin services independently re-read the persisted user role/status; unknown status values fail closed.
- User role/status writes reject changes to the acting admin. A transaction lock serializes last-active-admin checks; suspension revokes the target’s sessions. Admin DTOs omit passwords, accounts, sessions and auth internals.
- Store manager assignment accepts only an active `store_manager` and uses a conditional one-store association in a transaction with the store write and audit record.
- Product/category/coupon/review/order/config mutations validate strict request schemas and record audit metadata. Review removal and aggregate recalculation share a transaction.
- Admin order changes do not write `paymentStatus` or payment attempts. SSLCommerz payment remains IPN-authoritative. Global fulfilment advances one canonical step only when every store group is aligned. Admin cancellation is limited to confirmed, unfulfilled, unpaid COD; paid orders require a verified refund flow, and unpaid SSLCommerz orders are not cancellable here.
- Payment views omit gateway URLs, `valId`, bank/card references and other callback payloads. There is no admin refund endpoint in this phase.
- Revenue is integer poisha. SSLCommerz requires a non-risk-held `paid` attempt, paid order, non-cancelled order and no refund-pending/refunded attempts. COD requires delivered and independently marked paid. Pending, failed, cancelled and refunded cases are excluded. Platform revenue sums recognized order totals, including configured delivery fees; store reports keep their existing merchandise allocation.
- Report dates use `Asia/Dhaka`; from/to are inclusive calendar dates and the range is limited to 366 days.

## 4. Tests and verification

| Check | Command/result |
|---|---|
| Full local unit suite | `node --import tsx --test tests/unit/*.test.ts` — **96/96 pass**, 0 failed |
| Admin test static typecheck | `npx tsc --ignoreConfig --noEmit --target ES2022 --module NodeNext --moduleResolution NodeNext --types node --esModuleInterop --strict --skipLibCheck tests/integration/admin.test.ts tests/unit/admin.test.ts` — pass |
| Typecheck | `npm run typecheck` — pass |
| Lint | `npm run lint` — pass |
| Build | `npm run build` — pass |
| Whitespace | `git diff --check` — pass |
| Atlas DNS diagnosis | One configured loopback resolver; Atlas SRV lookup failed with `ECONNREFUSED` / `querySrv`; ordinary public A lookup failed with `ECONNREFUSED` / `queryA` |
| Atlas integration | **Not run**: Atlas was unreachable at the DNS check. `tests/integration/admin.test.ts` is added but has no live result. No localhost database fallback was used. |
| Full backend suite | **Not run**: the package suite includes Atlas-backed integration tests, and live tests were not run while Atlas DNS was unavailable. |

The integration test covers admin-only boundaries, user suspension/session revocation, concurrent manager assignment, store status/profile changes, product/review/coupon moderation, payment redaction, safe order transitions, revenue exclusions, all report endpoints, delivery configuration and audit records. It also has targeted cleanup for uniquely suffixed test fixtures; because it was not run, no Phase 7 Atlas fixtures were created and no Atlas cleanup query was possible.

## 5. Limitations and operator follow-up

1. Restore the approved VPN/network DNS resolver so ordinary A and Atlas SRV queries work, then run the isolated Atlas integration suite against `freshfly_test`. Do not substitute localhost or hardcoded addresses.
2. No refund workflow is implemented; admin cannot cancel paid orders or mark payment attempts refunded.
3. COD collection confirmation remains an independent trusted process. Delivery alone does not count as recognized revenue.
4. Global admin fulfilment edits are intentionally unavailable while store groups are at different states; use store-scoped manager workflows in that case.
5. Admin report responses are bounded daily aggregations; no export/materialized reporting system is added.
6. User documents without the new status field are treated as active for compatibility; new writes use `active|suspended`.

## 6. Git and operational status

- Branch: `main`, tracking `origin/main`; working tree remains dirty and uncommitted.
- The Phase 6 modified/untracked files present before this task remain in place; `PHASE_6_STORE_MANAGER_REPORT.md` was not edited.
- Phase 7 adds `src/modules/admin/`, `src/common/admin-security.ts`, delivery config model/service, `tests/unit/admin.test.ts`, `tests/integration/admin.test.ts`, and this report. It also updates the existing auth, store, catalogue, coupon, delivery, order, review and router code plus API/schema/business docs and the test script.
- No frontend or environment file was changed. No commits, pushes, deployment, history rewrite, or database mutation was performed in this phase.

Captured `git status --short --branch`:

```text
## main...origin/main
 M FreshFly-server/docs/API_SPECIFICATION.md
 M FreshFly-server/docs/BUSINESS_LOGIC_SPECIFICATION.md
 M FreshFly-server/docs/DATABASE_ARCHITECTURE.md
 M FreshFly-server/package.json
 M FreshFly-server/src/integrations/better-auth/auth.ts
 M FreshFly-server/src/integrations/better-auth/role-assignment.ts
 M FreshFly-server/src/middlewares/authenticate.ts
 M FreshFly-server/src/modules/cart/pricing.service.ts
 M FreshFly-server/src/modules/categories/categories.routes.ts
 M FreshFly-server/src/modules/categories/categories.service.ts
 M FreshFly-server/src/modules/coupons/coupons.routes.ts
 M FreshFly-server/src/modules/coupons/coupons.service.ts
 M FreshFly-server/src/modules/delivery/delivery.routes.ts
 M FreshFly-server/src/modules/delivery/delivery.service.ts
 M FreshFly-server/src/modules/orders/orders.model.ts
 M FreshFly-server/src/modules/orders/orders.service.ts
 M FreshFly-server/src/modules/payments/payments.service.ts
 M FreshFly-server/src/modules/products/products.model.ts
 M FreshFly-server/src/modules/products/products.routes.ts
 M FreshFly-server/src/modules/products/products.service.ts
 M FreshFly-server/src/modules/products/products.validator.ts
 M FreshFly-server/src/modules/reviews/reviews.service.ts
 M FreshFly-server/src/modules/router.ts
 M FreshFly-server/src/modules/stores/stores.model.ts
 M FreshFly-server/src/modules/stores/stores.routes.ts
 M FreshFly-server/src/modules/stores/stores.service.ts
 M FreshFly-server/src/modules/stores/stores.validator.ts
 M FreshFly-server/tests/integration/catalogue.test.ts
 M FreshFly-server/tests/integration/orders.test.ts
 M FreshFly-server/tests/unit/catalogue.test.ts
 M docs/API_DOCUMENTATION.md
 M docs/DATABASE_SCHEMA.md
?? FreshFly-server/docs/PHASE_6_STORE_MANAGER_REPORT.md
?? FreshFly-server/docs/PHASE_7_ADMIN_DASHBOARD_REPORT.md
?? FreshFly-server/src/common/admin-security.ts
?? FreshFly-server/src/modules/admin/
?? FreshFly-server/src/modules/delivery/delivery-config.model.ts
?? FreshFly-server/src/modules/delivery/delivery-config.service.ts
?? FreshFly-server/src/modules/inventory/
?? FreshFly-server/src/modules/store-manager/
?? FreshFly-server/tests/integration/admin.test.ts
?? FreshFly-server/tests/integration/store-manager.test.ts
?? FreshFly-server/tests/unit/admin.test.ts
?? FreshFly-server/tests/unit/store-manager.test.ts
```

## 7. Verdict

**PHASE 7 PARTIALLY COMPLETE.** Admin APIs, service-level authorization, guarded state changes, audit records and local checks are implemented and verified locally. Atlas-backed integration and the full backend suite remain unverified because the environment’s loopback DNS resolver refuses both SRV and ordinary A queries. Restore approved DNS, then run the added isolated integration coverage before treating Phase 7 as fully verified. Stop here; Phase 8 has not started.
