# Role Permission Matrix — Phase 1 foundation LIVE, business rows target

**Status (updated through Phase 8):** Implemented role boundaries are documented in the Phase 1–8 reports. Rows not listed in those reports remain normative target design, not an assertion that the feature exists. Role middleware and module-level persisted ownership checks are enforced at their routes/services.

Roles are server-owned: `customer` (default on all self-registration), `store_manager` (admin-created/approved, linked to exactly one store), `admin` (trusted bootstrap only). Clients can never set their own role (`input:false` + create/update hooks strip them); the only writer is the trusted server-side `assignUserRole` (operator bootstrap now; audited admin operations in a later phase) — there is no public role-update API.

## 1. Route-group matrix

| Area | Anonymous | Customer | Store manager | Admin |
|---|---|---|---|---|
| Public catalogue/categories/stores (read) | ✔ | ✔ | ✔ | ✔ |
| Register / login / Google / password-reset request | ✔ | — | — | — |
| Own profile read/update (permitted fields) | | ✔ own | ✔ own | ✔ own |
| Change own password | | ✔ | ✔ | ✔ |
| Own session list/revoke | | ✔ | ✔ | ✔ |
| Addresses (own) | | ✔ own | | |
| Cart / wishlist (own) | | ✔ own | | |
| Own orders (place/list/cancel/retry) | | ✔ own | | ✔ all (read/moderate) |
| Product reviews | | ✔ verified purchase | | |
| Manager store profile | | | ✔ own store | ✔ all |
| Manager product/inventory CRUD + bulk | | | ✔ own store | ✔ all |
| Manager order fulfilment (own groups) | | | ✔ own store | ✔ all |
| Manager sales/transactions | | | ✔ own store | ✔ all |
| Admin users/managers/stores/products moderation | | | | ✔ |
| Admin orders/transactions/refunds | | | | ✔ |
| Admin coupons/categories/settings/support queues | | | | ✔ |
| Support tickets | — | ✔ create/own/reply | ✔ own-store read/reply/claim; cannot close | ✔ all, assign, moderate, audit |
| AI support assistant | | ✔ grounded ask + escalation | — | — |
| SSLCommerz IPN | gateway only (signature + validation API) | | | |
| SSLCommerz return landing | ✔ (display only — never proof) | ✔ | ✔ | ✔ |

## 2. Denial semantics (LIVE since Phase 1, verified over HTTP)

- No/invalid session on protected route → `401 UNAUTHENTICATED`
- Authenticated but wrong role, or right role but another owner's resource (incl. another store) → `403 FORBIDDEN` (404 acceptable where existence-hiding is preferred; pick per-endpoint in tests and stay consistent)
- Role-escalation input (`role`, `storeId`, `isAdmin` in body) → ignored/rejected by schema; never persisted
- Every ownership check re-loads the `storeId`/`userId` from the server-side user record — never from the request
- Phase 8 ticket endpoints use 404 for foreign customer/store tickets; managers use persisted store assignment and cannot assign other staff. `/ai/ask` is customer-only and has no mutation tools.

## 3. Lifecycle rules (target)

- Registration (email or Google) → `customer`. Google linking follows Better Auth policy verified at implementation (no implicit takeover of an existing password account without proof — decision recorded then).
- Manager creation/approval/store-assignment and any role/status change: admin-only, audited, last-admin demotion blocked.
- Account deletion requires re-authentication; order-retention policy = Step 01 open decision D7 (must be decided before account endpoints ship).
- Password reset: single-use expiring token, generic responses, session rotation after reset.
