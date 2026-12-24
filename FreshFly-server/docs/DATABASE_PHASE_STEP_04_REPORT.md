# Database Phase Step 04 — Safe Database Seeding

> **Follow-up:** This report records the initial review before Step 04A data preparation. The catalogue file is now prepared at `seeds/initial-catalogue.json`; see `DATABASE_PHASE_STEP_04A_REPORT.md`. No seeder or dry-run has been executed, and the live database has not been rechecked.

## Seed scripts and input review

- Reviewed `src/scripts/seed-catalogue.ts`, `seed-safety.ts`, `bootstrap-admin.ts`, and `bootstrap-guard.ts`.
- Catalogue input is operator-supplied JSON. No seed JSON/input file exists in the repository; the only server JSON files are package/TypeScript configuration files.
- `bootstrap-admin.ts` is an operator credentialed account bootstrap, not catalogue seed data; it was not run. Its admin-existence check catches lookup errors as “no admin,” so it should not be used until that fail-open behavior is addressed separately.

## Target data inspection

Read-only inspection explicitly selected `freshfly_test` and verified the effective database name before querying. Ping succeeded.

| Catalogue collection | Existing documents |
|---|---:|
| `categories` | 0 |
| `stores` | 0 |
| `products` | 0 |

No duplicate same-store product-name groups, missing product store/category references, or missing required catalogue key fields were found. No document contents were read. Since no seed input was supplied, existing data could not be matched against intended seed records.

## Dry-run and planned changes

- The existing dry-run was **not run**: it requires a seed JSON argument, and no operator input file is available. An empty or invented file would not validate the intended catalogue.
- Planned inserts, updates, and possible overwrites therefore cannot be calculated. No seed records were inserted or updated.

## Safety findings

- The dry-run validates the JSON and reports entry counts/slug bases only; it does not inspect the database or calculate insert/update/overwrite effects.
- Apply is a sequence of upserts without a transaction, so interruption can leave partial changes.
- Existing records may be overwritten: category defaults can reset `image`, `sortOrder`, and `isActive`; omitted store descriptions become empty; omitted product stock becomes zero and status becomes `draft`. A supplied product may explicitly be `active`.
- Products with an unresolved category or store are logged and skipped instead of failing the run. Duplicate slugs, ambiguous same-store product names, references, and intended active status cannot be assessed without the actual input.
- No dry-run or apply command, migration, seed, or write operation was executed. No database or application files were changed.

## Blocker and next action

**Seeding stopped safely.** Provide the intended catalogue JSON and confirm which existing values may be updated. Before apply, extend the plan to compare input against current documents, reject duplicate/ambiguous identities and unresolved references, explicitly approve any active products, and make the write batch transactional (or otherwise all-or-nothing). Then review the concrete insert/update/overwrite plan and rerun the database-free dry-run. Apply only with the existing exact-target guard for `freshfly_test` and confirmed write permission.

**Readiness for Step 05: No.** Step 04 is incomplete until seed data is supplied, validated, planned, and safely applied.
