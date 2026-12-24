# Step 03 Phase 2 — Catalogue Domain: Implementation Report

**Status: PASS (live-verified against Atlas, 2026-12-22…23).** `npm test`: 80/80 pass (19 live catalogue integration + 11 new unit), typecheck/lint/build clean.
Roadmap phase implemented: **Phase 2 — Catalogue domain** (`BACKEND_IMPLEMENTATION_ROADMAP.md` §2). Phase 0/1 untouched in behavior. No frontend files modified. No new dependencies.

## 1. Implemented

### Categories (`modules/categories`)
- Public `GET /api/v1/categories` (active only, sortOrder-sorted). Admin `GET/POST/PATCH/DELETE /api/v1/admin/categories`.
- Server-generated unique slugs from names (client slug rejected by strict schema; slug immutable on PATCH). Delete refuses (409) while products reference the category — deactivate instead.

### Stores (`modules/stores`)
- Public `GET /api/v1/stores?q&area` returns **verified** stores only.
- Admin: `POST /api/v1/admin/stores` (creates `pending`), `GET /api/v1/admin/stores?status`, `PATCH /api/v1/admin/stores/:id` — status transitions `pending→verified|suspended`, `verified→suspended`, `suspended→verified` (others → 409) and manager assignment/unassignment keeping `store.managerId` and the user's `storeId` (via Phase 1 trusted `assignUserRole`) consistent. Assigning a non-`store_manager` user → 409.
- Manager: `GET/PUT /api/v1/store-manager/store` — own profile only (name/description/logo/cover/address/hours/isOpen/geo); strict schema rejects `status`/`managerId`/`slug`. Manager with no assigned store → 403.

### Products + inventory (`modules/products`)
- Public shop contract exactly as specified: `GET /api/v1/products` with `q, category (slug|id), sort=recommended|price-asc|price-desc|newest|discount, min, max (poisha), stores=csv (slug|id), sale=1, page, limit` + `meta`. Only `active` products from non-suspended stores. `discount` ranks by (compareAt−price)/compareAt with deterministic tie-breaks; `min>max`/bad sort → 400.
- Detail `GET /api/v1/products/:id` (slug or ObjectId): store summary, derived `availableQty`/`inStock`, `relatedIds` (same category, max 4); unknown/draft/suspended-store → 404 envelope.
- Manager: `GET/POST /store-manager/products`, `PATCH /:id`, `DELETE /:id` (archives — never hard-deletes), `PATCH /bulk` (all-or-nothing: every item ownership/value-checked before any write; other-store item → 403 with nothing applied). `storeId` always from the session record; strict schemas reject client `storeId`/`reservedQty`. Cross-store product access by id → **404** (existence-hiding, consistent).
- Inventory counters `stockQty`/`reservedQty` (available derived server-side); `stockQty < reservedQty` rejected (400). Reserve/commit operations arrive with orders (Phase 4).
- Admin: `GET /admin/products?status&storeId`, `PATCH /admin/products/:id` (status moderation only).
- Money is integer **poisha** + `currency:"BDT"` in DTOs (D2).

### Reviews (`modules/reviews`, mounted under products)
- `GET /products/:id/reviews` (paged; aggregates on product DTO), `POST` customer-only, rating 1–5, one per user+product → 409. Product `ratingAvg`/`reviewCount` maintained server-side.
- `verifiedPurchase` is **always false until Phase 4** (orders don't exist yet) and is never client-settable — documented interim state, not a silent claim.

### Delivery coverage (`modules/delivery`)
- `GET /api/v1/delivery/coverage?address=` (public) against `DELIVERY_COVERAGE_AREAS` env list (case-insensitive match). Unconfigured → fail-closed `{covered:false, configured:false}`. Real zones/fees remain an open product decision.

### Seed/migration tooling
- `src/scripts/seed-catalogue.ts`: idempotent upsert-by-slug from an operator-supplied JSON file (no catalogue data bundled/invented). Stores seed as `pending`. Run deliberately with real data; not executed in tests.

### Image storage
- **Not implemented**: provider undecided (D4). Image fields accept validated URL strings only; uploads plug into `integrations/storage` when chosen (later phase).

## 2. Files created/modified

Created: `src/common/slug.ts`, `src/common/model-registry.ts`, `src/modules/categories/{categories.model,categories.validator,categories.service,categories.routes}.ts`, `src/modules/stores/{stores.model,stores.validator,stores.service,stores.routes}.ts`, `src/modules/products/{products.model,products.validator,products.service,products.routes}.ts`, `src/modules/reviews/{reviews.model,reviews.service}.ts`, `src/modules/delivery/{delivery.service,delivery.routes}.ts`, `src/scripts/seed-catalogue.ts`, `tests/unit/catalogue.test.ts`, `tests/integration/catalogue.test.ts`, this report.
Modified: `src/config/env.ts` (+`DELIVERY_COVERAGE_AREAS`), `src/modules/router.ts` (mounts), `package.json` (test list), `tests/integration/health.test.ts` (products now 200; unknown-route test kept), `docs/API_SPECIFICATION.md` (status), `docs/DATABASE_ARCHITECTURE.md` (status), `docs/AUTHENTICATION_TESTING_REPORT.md` (Phase 2 results). No frontend files.

## 3. API endpoints (new)

| Endpoint | Auth | Behavior |
|---|---|---|
| `GET /api/v1/categories` | public | Active categories, sorted |
| `GET/POST /api/v1/admin/categories`, `PATCH/DELETE /:id` | admin | CRUD; delete 409 if referenced |
| `GET /api/v1/stores` | public | Verified stores, `q`/`area` filters |
| `GET/PUT /api/v1/store-manager/store` | store_manager (own) | Own profile; strict fields |
| `GET/POST /api/v1/admin/stores`, `PATCH /:id` | admin | Create (pending), list, status/manager moderation |
| `GET /api/v1/products` | public | Shop contract (above) + meta |
| `GET /api/v1/products/:id` | public | Detail + relatedIds |
| `GET/POST /api/v1/products/:id/reviews` | public / customer | Paged list / create (409 dup) |
| `GET/POST /api/v1/store-manager/products`, `PATCH /bulk`, `PATCH/DELETE /:id` | store_manager (own store) | Scoped CRUD/bulk/archive |
| `GET/PATCH /api/v1/admin/products` | admin | Moderation |
| `GET /api/v1/delivery/coverage` | public | Configured-area check |

## 4. Database changes

New Mongoose collections on the existing cached connection: `categories` (unique slug), `stores` (unique slug, status enum, managerId ref), `products` (unique slug, poisha fields, stock/reserved counters, rating roll-up incl. internal ratingSum, category/store/status indexes), `reviews` (unique userId+productId). Timestamps everywhere. Indexes per DATABASE_ARCHITECTURE §4. No changes to Better Auth collections.

## 5. Test evidence (exact counts)

Live run 2026-12-22/23 (Atlas via sourced `.env`, test-process-only DNS override as in Phase 0/1):
- `npm run typecheck` ✅ · `npm run lint` ✅ · `npm run build` ✅
- `npm test`: **80 tests, 80 pass, 0 fail, 0 skipped** — unit catalogue 11 new (slugify/uniqueSlug, discount/availability derivations, shop/product/bulk validators incl. strict storeId rejection, store transitions, coverage matcher, seed plan) + integration catalogue **19/19** (categories CRUD/dedupe/delete-guard, store assignment + invalid-role 409 + invalid transition 409, manager create/stock-floor/bulk-all-or-nothing/cross-store 404, full shop filter+sort+pagination contract, detail/related, out-of-stock visibility, reviews incl. duplicate 409 and aggregates 5★+3★→avg 4, admin archive, suspended-store exclusion, delivery coverage) + all Phase 0/1 suites.
- Integration cleanup verified in `after` (reviews/products/categories/stores/users deleted; counts asserted zero). Gate from roadmap met: shop filter contract green; other-store product → 404.

## 6. Security considerations

- Server-set ownership everywhere: manager writes scoped by session `storeId`; client `storeId`/`reservedQty`/`status`-on-manager-routes rejected by strict zod; cross-store reads/writes by id return 404 (no existence leak).
- Prices/stock re-validated server-side (poisha ints, compareAt≥price, stock≥reserved); bulk pre-validates all items before any write.
- Public catalogue excludes draft/archived products and suspended stores; suspended store products vanish publicly (tested).
- `q` is regex-escaped (no injection/`$where`); all queries via Mongoose typed filters.
- Role gates: admin routes 401 anon / 403 non-admin; manager routes likewise (tested).

## 7. Remaining blockers / external dependencies

- Image storage provider (D4) — URL-string fields only until chosen.
- Real delivery zones/fees (open product decision) — coverage is env-configured, fail-closed when unset.
- Verified-purchase reviews require orders (Phase 4); `verifiedPurchase=false` until then.
- Catalogue seed data itself is operator-supplied (script ready, no invented data).
- Frontend shop wiring is a separate tracked frontend task (not modified here).

## 8. Verdict

Phase 2 (Catalogue domain): **PASS**. Stopping here per instructions — **Phase 3 not started, awaiting approval.**
