# Database Phase Step 04A — Initial Grocery Catalogue Preparation

## Prepared data

Created `FreshFly-server/seeds/initial-catalogue.json`, a single combined input matching the existing catalogue seeder:

| Entity | Prepared |
|---|---:|
| Categories | 8 |
| Stores | 2 |
| Products | 31 |

The catalogue covers Bangladesh grocery staples and fresh produce, including miniket/Nazirshail rice, lentils, local vegetables, milk, eggs, chicken, rohu, cooking oil, flour, salt, tea, bread, and snacks. Prices are positive integer poisha (for example, `42000` = ৳420). Product images use valid `placehold.co` URLs as replaceable placeholders.

## Model, validation, and visibility review

- Category slugs and store slugs are generated from names using the current `slugify` function. Categories are active by the model default.
- Stores are created as `pending` with no manager; they require administrative review before public store listing.
- All 31 products are `draft`. The public product catalogue serves active products, so these seed products will not become publicly orderable until separately reviewed and activated.
- Product slugs are generated from `productSlugBase(store, productName)`, keeping them store-qualified and globally unique. Every product includes a valid in-file category and store reference; IDs are resolved by the seeder at insert time.
- Required model data is supplied or generated: product name, slug, unit, integer price, category/store IDs, and stock. Descriptions, image arrays, and stock are included.
- The seed schema now accepts product descriptions and up to eight validated image URLs, rejects active products, checks category/store references, and rejects duplicate generated category, store, or product slug bases.

## Repeatability and overwrite protection

`src/scripts/seed-catalogue.ts` now uses insert-only behavior:

- Existing category/store matches are reused unchanged; a same-slug/different-name collision fails closed.
- An existing product with the same store and name is skipped unchanged. Ambiguous duplicate matches fail closed.
- New products get a globally unique, store-qualified slug. No seed path updates or deletes existing records.
- Re-running after a partial failure skips completed inserts and continues missing ones. The operation is not transactional, so an interrupted run may leave a partial but safely repeatable catalogue.

## Validation performed

- Parsed the JSON and checked counts, references, unique generated slugs, integer prices, image URL format, and draft-only status using a local database-free validation.
- The focused catalogue unit test passed: **14 tests, 0 failures**. It validates the prepared file and rejects a missing category reference and an active product.
- Server TypeScript typecheck passed.
- No database connection was made. No seed script/dry-run was executed, and no database records or `.env`/`.env.local` files were changed.
- The earlier Step 04 report’s empty-database inventory is historical only; it was not rechecked for this preparation.

## Next step

From `FreshFly-server/`, run the existing database-free dry-run:

```sh
npx tsx src/scripts/seed-catalogue.ts seeds/initial-catalogue.json --dry-run
```

This validates the seed input and reports its counts without contacting MongoDB. It does not compare the input against live data or provide insert/skip counts. Before a later apply, confirm the exact isolated `freshfly_test` target and obtain a fresh read-only collision/impact plan; apply remains a separate, explicitly confirmed operation.
