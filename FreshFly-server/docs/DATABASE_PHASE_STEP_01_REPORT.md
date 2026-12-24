# Database Phase Step 01 — Architecture Review

**Scope:** Static review of backend schemas, services, scripts, and docs only. No database connection, tests, migrations, seeds, or code changes.

## Existing structure and relationships

Persistence is split between Better Auth’s MongoDB driver adapter and Mongoose domain models. There are 18 registered Mongoose models across 15 model files, four Better Auth-owned collections (`user`, `session`, `account`, `verification`), and the raw `admin_guard` collection. Explicit Mongoose collection names are used for `addresses`, `ai_daily_usage`, `supporttickets`, and `supportticket_events`; most other models rely on Mongoose defaults.

Domain collection concepts are categories, stores, products, reviews, carts, wishlists, addresses, orders/counters, payments, coupons/redemptions, stock adjustments, delivery config, admin audit, AI daily usage, and support tickets/events.

- **Identity and commerce:** stores link to manager users; products reference stores and categories; reviews reference users/products. Carts and wishlists are user-owned and reference products. Addresses are user-owned; orders snapshot address and product/store details so later edits do not rewrite order history.
- **Orders and money:** orders reference users, embed item snapshots and per-store fulfilment groups, and may reference coupon redemptions. Payment attempts reference orders/users. Coupon redemptions reference coupons/users/orders. Stock adjustments reference stores/products/actors.
- **Operations:** support tickets reference users and optional store/order/product/assignee records; events reference tickets. Delivery config, admin audit records, counters, and daily AI usage support their respective modules.

References are ObjectIds or Better Auth IDs, not foreign keys; referential checks are service-level. No Mongoose `User` model or `.populate()` usage was found.

## Validation and indexes

- Mongoose schemas provide required fields, enums, ranges, timestamps, and some strict schemas; route Zod validators add stricter input checks. However, MongoDB collection-level `$jsonSchema` validators are not defined. Poisha amounts and quantities are generally `Number` + range constraints, not integer constraints at the schema layer. Coupon type/value consistency is enforced on create input but is not maintained by the update validator when values change.
- Important unique/partial indexes are declared for slugs, cart/wishlist ownership, order idempotency/public number, review uniqueness, per-store SKU, default addresses, coupon codes, counters, support references, and AI daily quota/TTL.
- No migration or explicit index-reconciliation tool is present. Physical index state cannot be confirmed by this static review. Several single-field indexes appear prefix-covered by compound indexes (products, orders, payments, support, inventory, and coupon redemptions); confirm query patterns/plans before removing any. Catalogue name/description regex search and recommended/newest sorting also lack matching explicit indexes.

## Missing or inconsistent definitions

1. **Documentation drift:** the architecture table uses plural auth collection names, while the adapter/code uses singular names. It marks `stores.slug` optional, but the schema requires it and makes it unique. The docs call the admin audit collection `admin_audit_logs`, but its Mongoose model has no explicit collection override. Payment docs promise a sparse-unique `gatewayRef`; the model has no such field/index (it has sparse `valId`), and the documented payment status/field names differ from the state machine/model. Order total field names also differ, and the docs omit the `CouponRedemption` model. Older architecture docs still describe Mongoose as absent and a single shared pool, contrary to current code and `DATABASE_CONNECTION_STRATEGY.md`.
2. **Product identity collision:** product `slug` is globally unique, and catalogue seeding upserts products by slug alone. Same-named items from different stores can collide or cause an existing product to be reassigned. Decide whether product identity should include store (for example, unique `{storeId, slug}`) before catalogue seeding.
3. **Planned-only collections:** `contactmessages`, `newslettersubscriptions`, `mealplans`, `shoppinglists`, and `notifications` have no current model; docs identify these as unimplemented/planned. The `admin_guard` collection is raw-driver-managed rather than schema-backed.
4. **Database-level invariants:** one-store-per-manager is enforced by transactional service logic, not a unique database index. Other cross-document and arithmetic invariants likewise depend on service transactions/guards.

## Seed safety and recommended next step

- `seed-catalogue.ts` requires an operator JSON file and defaults stores to `pending` and products to `draft`, but supplied product status can be `active`. It performs sequential upserts that overwrite existing records by slug, has no runtime seed-file schema validation, transaction, dry-run, or explicit database-target guard, and can leave partial changes on failure. Do not run against a shared/runtime database as-is.
- `bootstrap-admin.ts` is an operator-only credentialed action, not catalogue seed data. Its `hasAdminUser().catch(() => false)` turns a failed admin precheck into “no admin”; fail closed on lookup errors before using it.

**Recommended next database step:** approve a canonical collection/field contract (including product identity and payment ledger), then add an explicit, versioned migration/index plan with validation and rollback notes. Make catalogue seeding validate and preview input, key products by the approved identity, and require an isolated target before any write. No physical database changes were made or verified here.
