# Database Phase Step 02 — Schema and Seed Reconciliation

**Scope:** Static code and documentation reconciliation only. No MongoDB connection, live index inspection, migration, seed execution, data deletion, environment/credential edit, or deployment was performed.

## Outcomes

- Updated `DATABASE_ARCHITECTURE.md` to reflect the current Better Auth collection names, required store slug, order snapshots/totals, payment-attempt fields/statuses, coupon-redemption model, audit-log collection, and planned-only collections. The document distinguishes Mongoose declarations from physical indexes; live index state remains unverified.
- Recorded the current payment contract: `tranId` is the unique gateway attempt identifier; `valId` is a sparse, non-unique field; the attempt statuses come from the orders state machine. The documented `gatewayRef` field/index and `pending` attempt status do not exist in current code.
- Kept product slugs globally unique because public product and review routes accept a slug without a store key. New manager-created and seeded products now use a store-qualified slug base. Seed upserts are scoped to a store and preserve a matching legacy slug, avoiding reassignment of a same-named product from another store. Existing slugs are not backfilled.
- Added runtime seed-file validation, a database-free default dry-run, and a fail-closed apply guard requiring `NODE_ENV=development|test`, an explicitly configured `freshfly_dev`, `freshfly_test`, or `freshfly_sandbox` database, an allowed MongoDB host, and matching `--confirm-target=<database>@<host>`. Seeded stores default to `pending`; products default to `draft`.
- Disabled Mongoose automatic index creation in production. Index declarations themselves were not changed as part of this step. Production index work remains a separately reviewed migration task.
- Updated connection and backend architecture docs to describe the existing Mongoose/domain + Better Auth/driver arrangement and its production index policy.

## Verification

- `npm run typecheck` — passed.
- `node --import tsx --test tests/unit/catalogue.test.ts` — passed; covers product slug bases and the seed-target guard. No database was contacted.

## Remaining constraints and follow-up

- There is no migration/index-reconciliation runner. No claim is made about physical Atlas indexes, duplicate data, or query plans.
- The catalogue apply path performs sequential upserts and is not transactional; an interrupted run may be partial. Apply only to an explicitly confirmed isolated development/test database, and review/backup the target before use.
- Product slug changes apply to newly created/seeded products; current records keep their existing slugs. Any future slug backfill needs a separate compatibility and duplicate-preflight plan.
- Before production rollout, implement and review a versioned migration process with exact-target checks, duplicate-key preflight, additive index creation, verification, and separately approved index removals. Do not use `syncIndexes()` in production.
