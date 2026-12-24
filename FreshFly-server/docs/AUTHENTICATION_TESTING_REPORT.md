# Authentication Testing Report — Step 03

**Phase 0 (database gate): executed live against Atlas on 2026-12-22 — all PASS (previous revision of this file; details in `STEP_03_AUTH_IMPLEMENTATION_REPORT.md`).**
**Phase 1 (core authentication): executed live against Atlas on 2026-12-22 — 49/49 PASS (below).**

## Phase 1 executed results (2026-12-22)

Commands (server env sourced from `.env`, `NODE_ENV=test`; test-process-only DNS override for this machine's broken system DNS — application code untouched):

| Command | Result |
|---|---|
| `npm run typecheck` | ✅ PASS |
| `npm run lint` | ✅ PASS (oxlint, no warnings) |
| `npm test` | ✅ **49 tests / 49 pass / 0 fail / 0 skipped** |
| `npm run build` | ✅ PASS |

Suite breakdown: unit env+envelope+db (pre-existing) + `tests/unit/authz.test.ts` (14: role vocabulary/normalization, requireRole 401/403 matrix, store ownership helpers, profile DTO whitelist, strict profile validator, bootstrap guard incl. no-credential-echo) + health integration (pre-existing) + `tests/integration/auth.test.ts` (**12 live HTTP tests, all pass**).

### Live HTTP integration evidence (real app + real Better Auth handler, real signed cookies)

| # | Scenario (task §4) | Result |
|---|---|---|
| 1 | Customer registration | ✅ 200, `role:"customer"` in response + DB |
| 2 | Duplicate registration | ✅ No second account; original id/password intact (attacker password → 401, original → 200) |
| 3 | Customer login | ✅ 200 + session cookie; `GET /api/v1/users/me` 200 |
| 4 | Invalid login | ✅ 401, no usable session |
| 5 | Logout | ✅ Sign-out 200; subsequent `/users/me` → 401 |
| 6 | Valid session retrieval via HTTP | ✅ Real `Set-Cookie` forwarded; cookie `HttpOnly` + `SameSite=Lax` asserted |
| 7 | Invalid + expired session | ✅ Garbage cookie → 401 `UNAUTHENTICATED`; session doc `expiresAt` in past → 401 (never 500) |
| 8 | Public role injection | ✅ `role:"admin"` sign-up → stripped, created as customer; `storeId` → 400; `isAdmin` → 422; PATCH `{role:"admin"}` → 400, DB unchanged |
| 9 | Customer → admin endpoints | ✅ 403 `FORBIDDEN` |
| 10 | Customer → manager endpoints | ✅ 403 |
| 11 | Store manager → admin endpoints | ✅ 403 |
| 12 | Manager ownership enforcement | ✅ Own store (`store-a`, assigned via trusted `assignUserRole`) → 200; other store (`store-b`) → 403 |
| 13 | Admin access | ✅ Admin gate 200, any-store access 200, `/users/me` shows `role:"admin"` |
| 14 | Unauthenticated rejection | ✅ 401 on `/users/me` and every probe gate |
| 15 | Sensitive field exclusion | ✅ No plaintext/hash/`password` key in sign-in or `/users/me` bodies; stored credential ≠ plaintext and ≥20 chars (hash) |

Notes: role gates 9–13 run through the **production middleware** mounted on a test-only probe app (production business routes arrive in later phases); manager/admin fixtures are promoted via the production trusted path `assignUserRole`. Cleanup verified in `after`: zero residual test users in `user` (account/session/verification also deleted per user).

## Phase 0 executed results (2026-12-22, unchanged)

| Check | Result |
|---|---|
| `.env` present + required vars configured (values never printed) | ✅ PASS |
| Mongoose live connection (`connectMongoose()`, app's own code) | ✅ PASS |
| Connection reuse / singleton identity | ✅ PASS |
| Replica-set transaction: abort rolls back / commit persists | ✅ PASS |
| Driver ping on same DB | ✅ PASS |
| RW permissions (insert/update/delete + BA writes) | ✅ PASS |
| Better Auth: temporary user/account/session persisted, sign-in | ✅ PASS |
| Cleanup: spike records deleted, totals verified | ✅ PASS (`user=0 account=0 session=0`) |
| Baseline: typecheck / lint / test / build | ✅ PASS (20/20 at that time) |

Environment note: this machine's system DNS (router) is broken; verification used a test-process-only resolver override. All database/HTTP operations were real. See `STEP_03_AUTH_IMPLEMENTATION_REPORT.md` §2 (Phase 0) and `STEP_03_PHASE_1_IMPLEMENTATION_REPORT.md` §4.

## Phase 2 catalogue tests (2026-12-22/23, live Atlas)

`npm test` overall: **80/80 pass** (see `STEP_03_PHASE_2_IMPLEMENTATION_REPORT.md` §5). New: `tests/unit/catalogue.test.ts` (11) and `tests/integration/catalogue.test.ts` (**19/19**): shop filter contract (`q/category/sort/min/max/stores/sale` + meta), manager cross-store 404, bulk all-or-nothing, stock-floor validation, reviews + aggregates, suspended-store exclusion, delivery coverage. Cleanup asserted zero-residual in `after`.

## Phase 3 cart/coupon tests (2026-12-22/23, live Atlas)

`npm test` overall: **108/108 pass** (see `STEP_03_PHASE_3_IMPLEMENTATION_REPORT.md` §8). New: `tests/unit/cart-pricing.test.ts` (11) and `tests/integration/cart.test.ts` (**17/17**) incl. concurrent coupon redemption (8 attempts vs limit 3 → exactly 3 succeed, ledger consistent) and transaction-rollback assertions. Note: parallel test files share one Atlas DB, so catalogue shop assertions are scoped to their own stores.

## Remaining matrix (later phases)

Password-reset enumeration/expiry/rotation (needs mail provider), Google OAuth (needs credentials), rate-limit 429 smoke (auth limiter exists at 100/min; not load-tested), last-admin demotion protection (admin endpoints don't exist yet), cross-account resource IDOR (business modules don't exist yet).
