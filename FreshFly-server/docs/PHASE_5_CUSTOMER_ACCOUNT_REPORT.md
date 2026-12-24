# Phase 5 — Customer Account Management Report

**Scope:** `FreshFly-server` only. No frontend changes, no deploy, no commits, no `.env` edits, no destructive DB operations.
**Date:** 2026-12-23
**Verdict:** **PHASE 5 COMPLETE** — with one deferred item (account deletion, open decision D7) listed under Known limitations. Stopped for operator review; Phase 6 not started.

---

## 1. Implemented features

| Area | What was built |
|---|---|
| Profile | Read own profile (whitelisted DTO incl. `phone`). Update name, phone (BD format, `null` clears), image. Email, role, storeId, emailVerified, status and id are rejected with 400 by a strict schema. |
| Password | Change password through Better Auth `changePassword` (hashing and verification stay in the library). Other sessions are revoked; the current device receives a fresh session cookie. |
| Address book | Create, list, edit, delete, set default. Max 10 per customer. Exactly one default, DB-enforced. First address auto-defaults. Deleting the default promotes the most recently updated remaining address. |
| Checkout address source | `POST /orders` accepts either `addressId` (owner-checked inside the placement transaction) or an inline `address`, exactly one. The address is snapshotted onto the order. |
| Order snapshots | Order `address` and `billingAddress` are copied at placement. Later address edits or deletes do not change past orders. |
| Order history | Existing paginated `GET /orders` and `GET /orders/:id` (by id or `#FF-…` number) verified for pagination, filtering, and cross-user isolation. |
| Reorder | `POST /orders/:id/reorder` copies lines into the cart at **current** price and stock, using the shared `mergeGuestCart` rules. It places no order. Unavailable and capped lines are returned in `conflicts`. Any status of an own order is allowed. |
| Overview | `GET /users/me/overview` returns counts and totals only: addresses (count, default id), cart (lines, items, subtotal, total, unavailable lines), wishlist (count, unavailable), orders (total, active). Composed from the owning services. |
| Guest-merge fix | `mergeGuestCart` no longer shrinks an existing cart line when stock has dropped. The cap is `min(current + requested, max(available, current))`. The stock problem is still flagged on read (`insufficient_stock`). |

## 2. Endpoints (all under `/api/v1`, standard envelope)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/users/me` | any signed-in | Whitelisted profile, now includes `phone` |
| PATCH | `/users/me` | any signed-in | name / phone / image only; unknown or privileged keys → 400 |
| POST | `/users/me/password` | any signed-in | body `{currentPassword,newPassword}`; rate-limited 10 / 15 min per IP; forwards Better Auth `Set-Cookie`; wrong password → 400, Google-only account → 409 |
| GET | `/users/me/overview` | customer | aggregates only |
| GET | `/users/me/addresses` | customer | default first |
| POST | `/users/me/addresses` | customer | 201; 409 at limit (10) |
| PATCH | `/users/me/addresses/:id` | customer | no `isDefault`, no owner keys; 404 for others' ids |
| DELETE | `/users/me/addresses/:id` | customer | promotes a new default if needed |
| POST | `/users/me/addresses/:id/default` | customer | idempotent |
| POST | `/orders` | customer | now accepts `addressId` **or** `address` |
| POST | `/orders/:id/reorder` | customer | 200 with `{sourceOrderNo, cart, conflicts}` |

Staff accounts (store manager, admin) get 403 on `/users/me/addresses*` and `/users/me/overview`. `/users/me` remains available to all signed-in users.

## 3. Database changes and indexes

- **New collection `addresses`** (model `CustomerAddress`). Separate from `user` because `user` is Better Auth-owned. This deviates from the earlier embedded plan in `DATABASE_ARCHITECTURE.md`, which is updated to match.
  - Fields: `userId`, `label`, `name`, `phone`, `street`, `apartment`, `area`, `city`, `postalCode`, `notes`, `isDefault`, timestamps.
  - Index `{userId: 1, createdAt: 1}`.
  - **Partial unique index** `uniq_default_address_per_user` on `{userId: 1}` where `isDefault: true`. A second default for the same customer fails with E11000 (verified live).
- **`user` collection:** new additional field `phone` (`input: true`, `required: false`) declared in the Better Auth config. Sign-up cannot set it: the create hook sets it to `null`. Better Auth merges hook output over the input, so an explicit `null` is required; `delete` alone does not work (found and fixed during testing).
- No new order fields. The order `address` snapshot schema from Phase 4 is reused.

## 4. Ownership and security guarantees

- Every address query is scoped by the session user id. Another customer's address id returns **404** (same as a missing id), never the data.
- Checkout `addressId` ownership is checked **inside** the placement transaction. A foreign or deleted address yields 404 and no order is created; the cart is kept (verified live).
- Mass-assignment: `updateProfileSchema`, `changePasswordSchema`, `createAddressSchema`, `updateAddressSchema` and checkout are all `.strict()`. Privileged keys (`role`, `storeId`, `email`, `emailVerified`, `status`, `userId`, `isDefault` on patch, `_id`) return 400 and persist nothing (verified live).
- Role and store fields are still stripped in the Better Auth update hook (defence in depth from Phase 1).
- Responses never include password hashes, sessions, tokens, or accounts (DTO whitelist; verified in unit and live tests).
- Password change uses Better Auth's own verification. Old session cookies are revoked, and the old password stops working (verified live). Tokens are not echoed in the body.
- Rate limiting on password change (`createRateLimiter`). Rate limiters are in-memory per process; this is the documented serverless caveat.
- Anonymous calls to every new route return 401 (verified live).

## 5. Tests and results (actual runs)

| Suite | Command | Result |
|---|---|---|
| Phase 5 unit | `node --import tsx --test tests/unit/account.test.ts` | 17 / 17 pass |
| Phase 5 integration (live Atlas) | `node --import tsx --test tests/integration/account.test.ts` | 40 / 40 pass |
| Full backend suite | `npm test` | **197 / 197 pass** (Phase 4 baseline 140 + 57 new) |
| Typecheck | `npm run typecheck` | clean |
| Lint | `npm run lint` (oxlint `src tests`) | clean |
| Build | `npm run build` | clean |

Covered scenarios: profile read and update; invalid profile input; role escalation attempts; unauthorized requests; address CRUD and validation; 10-address cap; cross-user address access; default uniqueness (service and DB index); deletion with order snapshot preservation; checkout with addressId, inline, both, neither, and foreign id; order pagination, detail by id and by number, cross-user order access; reorder at current price, with draft and deleted products, and with stock caps; cart and wishlist ownership; guest-merge edges (duplicates summed, over-stock cap, stock drop does not shrink, draft and unknown products, zero stock, price smuggling, anonymous); password change (wrong password, reuse, short, extra keys, session revocation, new password works).

**Live DB verification:** integration tests ran against the configured MongoDB Atlas database using unique per-run suffixes. The `after` hook deletes all test users, sessions, accounts, verification rows, addresses, carts, wishlists, orders, products, categories and stores, then asserts zero residual documents (all assertions passed). No credentials were printed or committed.

**Test-environment notes (not product defects):**
- `tests/setup.ts` supplies a local `MONGODB_URI` default, so integration runs need `.env` and `.env.local` loaded. This matches the existing suites.
- One early run hit an Atlas-side `MaxTimeMSExpired` on a `dbStats` space-quota check during the first write to `addresses`, returning 500. A rerun passed and it did not recur in the later runs.
- `tests/unit/authz.test.ts` expected DTO keys were updated for the new `phone` field (intended contract change).
- `tests/integration/cart.test.ts` counted coupon redemptions across the whole collection, which raced with `orders.test.ts` running in parallel. It now counts redemptions for the test's own coupon only. The assertion is unchanged in meaning.

## 6. Known limitations

1. **Account deletion (`DELETE /users/me`) is not implemented.** The retention and anonymisation policy (D7) is an open product decision. Orders are financial records and must be kept with the user link anonymised.
2. **Email change is unsupported.** It needs a verified change-email flow and the mail provider (Phase 9 / D3). `email` in PATCH returns 400.
3. Address book is capped at 10 per customer (a product choice, adjustable via `MAX_ADDRESSES_PER_CUSTOMER`).
4. Password-change and general rate limiters are per process. On serverless or multi-instance deployment the effective limit is per instance.
5. Reorder re-resolves prices but does not reserve stock; stock is checked at checkout as before.
6. The address `label` is not accepted at checkout (checkout snapshots delivery fields only).
7. Phone validation is Bangladesh-specific (`bdPhone`: `01[3-9]xxxxxxxx` or `+8801[3-9]xxxxxxxx`).

## 7. Git status before / after

- **Before** (`p5-git-before.txt`): branch `main`, tracking `origin/main`, HEAD `745a1e6 added favicon`, 41 changed or untracked entries plus the branch header. This includes pre-existing operator work across client, server, and docs, which was preserved.
- **After:** HEAD unchanged (`745a1e6`), **41 entries**, identical to before. Phase 5 changes are uncommitted in the working tree and are not in the status list as new paths beyond `FreshFly-server/src/modules/`, `src/common/`, `src/integrations/`, `src/middlewares/`, `tests/`, and `docs/` (directories already untracked before this phase). No commits, pushes, or history changes were made.

Files added or changed by Phase 5 (server only):
- New: `src/common/address-schema.ts`, `src/common/password-policy.ts`, `src/modules/users/addresses.{model,validator,service,routes}.ts`, `src/modules/users/overview.service.ts`, `tests/unit/account.test.ts`, `tests/integration/account.test.ts`, `docs/PHASE_5_CUSTOMER_ACCOUNT_REPORT.md`.
- Changed: `src/modules/users/{users.routes,users.service,users.validator,profile-dto}.ts`, `src/middlewares/authenticate.ts`, `src/integrations/better-auth/auth.ts`, `src/modules/orders/{orders.service,orders.routes,orders.validator}.ts`, `src/modules/cart/cart.service.ts`, `tests/unit/authz.test.ts`, `tests/integration/cart.test.ts`, `package.json` (test script), `docs/API_SPECIFICATION.md`, `docs/DATABASE_ARCHITECTURE.md`.

## 8. Verdict

**PHASE 5 COMPLETE**, with account deletion deferred pending decision D7 (see limitation 1). Phase 6 has not been started. Awaiting operator review.
