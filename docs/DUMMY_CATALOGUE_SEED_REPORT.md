# FreshFly Dummy Catalogue Seed — Step 02

**Prepared:** 2026-12-25  
**Status:** Prepared, validated, and applied to production with explicit approval (Step 02B).

## Summary

Prepared `FreshFly-server/seeds/dummy-catalogue-v1.json` using the existing catalogue seed system. The catalogue is Bangladesh-market demo data in BDT, stored as integer poisha. The approved insert-only production apply completed and was verified read-only afterward. No Mongoose model/schema or Vercel setting was changed; no existing records were updated or deleted.

| Entity | Prepared | Production action |
|---|---:|---|
| Main categories | 15 | Inserted 15 |
| Flat subcategory categories | 45 | Inserted 45 |
| Total category records | 60 | Inserted 60 |
| Demo stores | 2 | Inserted 2 |
| Products | 180 | Inserted 180 |

## Schema and relationship decisions

- The implemented `Category` model is flat: it has `name`, `slug`, `image`, `sortOrder`, and `isActive`, but no parent/subcategory field. Products have one required `categoryId`.
- Per the selected flat-category option, the seed has 15 exact main-category names and 45 additional active category records named `Main Category — Subcategory`. Products link directly to one of these 60 flat categories. The public API/UI will list all 60 as top-level categories; it will not provide nested navigation.
- Product fields match the existing schema: name, SKU, unit, description, images, integer `pricePoisha`, optional `compareAtPoisha`, category/store references, stock, status, and badges.
- The model has no `brand`, Bangla-name, or separate subcategory-reference field. Those fields were not invented or added. Product names are English.
- The current price is stored in `pricePoisha`; for discounted items this is the sale price, while `compareAtPoisha` stores the higher regular/reference price. This matches the API and existing sale display logic.
- Product images use the existing seed strategy (`placehold.co`) as deterministic, product-labelled placeholders. The backend has URL fields but no configured product-image storage/upload integration. They are placeholders, not actual product photographs.

## Category and product distribution

Every flat category has three products. Each main-category family has 12 products: three linked directly to the main category and three linked to each of its three prefixed flat subcategories.

| Main category (exact requested name) | Flat subcategories | Products | Sale products |
|---|---|---:|---:|
| Staples & Grains | Rice & Aromatic Rice; Lentils & Pulses; Flour, Atta & Grains | 12 | 2 |
| Fresh Produce | Vegetables; Fruits; Herbs & Spices | 12 | 2 |
| Dairy & Bakery | Milk & Cream; Yogurt, Cheese & Butter; Bread & Bakery | 12 | 2 |
| Frozen & Ready-to-Cook | Frozen Paratha & Breads; Frozen Snacks & Appetizers; Frozen Meat & Seafood | 12 | 2 |
| Snacks & Beverages | Chips, Biscuits & Sweets; Tea & Coffee; Juice & Soft Drinks | 12 | 2 |
| Personal Care | Hair Care; Skin Care & Bath; Oral Care & Hygiene | 12 | 2 |
| Household & Cleaning | Laundry Care; Dishwashing & Surface Cleaning; Tissue & Household Essentials | 12 | 2 |
| Baby Care | Diapers & Wipes; Baby Food & Feeding; Baby Bath & Care | 12 | 2 |
| Sauces, Pickles & Canned Food | Sauces & Condiments; Pickles & Chutneys; Canned & Packaged Food | 12 | 2 |
| Health & Organic Food | Organic Snacks & Honey; Health Drinks & Nutrition; Natural Pantry Staples | 12 | 2 |
| Kitchenware & Plastics | Cookware & Utensils; Food Storage & Plastics; Kitchen Cleaning Tools | 12 | 2 |
| Stationery | School & Office Supplies; Writing & Paper; Art & Craft Supplies | 12 | 2 |
| Pet Care | Cat Food & Litter; Dog Food & Treats; Pet Hygiene & Accessories | 12 | 2 |
| Electrical & Basics | Bulbs & Batteries; Cables & Small Electrical; Household Basics | 12 | 2 |
| Seasonal & Misc | Ramadan & Eid Essentials; Gift Wrap & Party Supplies; Travel & Daily Misc | 12 | 2 |

Products include Bangladesh-relevant rice, pulses, produce, fish, chicken, dairy, frozen foods, snacks, household goods, and general super-shop merchandise. Prices are illustrative demo prices, not a live supplier price list.

## Stores

| Demo store | Area/city | Products | Seed status |
|---|---|---:|---|
| FreshFly Demo Dhanmondi Super Shop | Dhanmondi, Dhaka | 90 | `verified` |
| FreshFly Demo Uttara Family Market | Uttara, Dhaka | 90 | `verified` |

Stores are marked `verified` so they appear in the existing public store list. They have no manager assignment. The names/descriptions clearly identify them as demo data.

## Sale, featured, trending, and visibility

- **Sale:** 30 products, two per main-category family. Every sale record has `compareAtPoisha > pricePoisha` and the supported `sale` badge. The calculated discounts are approximately 10%–25% (poisha rounding can shift the displayed percentage by a fraction).
- **Featured:** 45 products have the supported `featured` badge.
- **Trending:** 45 products have the supported `trending` badge.
- **Publication:** all 180 products have `status: "active"` and positive stock.
- **Category visibility:** the existing seeder creates categories with `isActive: true`.
- **Store visibility:** both stores are `verified`; neither is suspended or missing.
- This satisfies the implemented public filters: active products from an existing non-suspended store; active categories; verified stores in the public store list. Sale queries additionally use the valid compare-at price.

## Seed markers and rerun/cleanup safety

Every newly inserted dummy record has an identifiable marker using supported fields:

- **Products:** SKU prefix `FFDEMO-V1-` with a unique sequential suffix.
- **Stores:** description prefix `[FreshFly seed: dummy-catalogue-v1]`.
- **Categories:** reserved `sortOrder` bands `9000–9014` for the 15 main entries and `9100–9144` for the 45 subcategory entries; cleanup must also match the exact category slugs/names in this fixture.

The existing seeder remains insert-only: matching categories/stores are skipped unchanged; products matching the store+SKU or store+name are skipped unchanged; conflicting category/store slugs or an SKU used for a different product fail closed. It does not update or delete existing documents. An interrupted apply can leave partial inserts; a rerun skips completed identities and continues. Future cleanup can target the product SKU prefix, store description marker, and the category marker plus the exact fixture slug list. No cleanup was run or added.

The fixture SHA-256 was `96a9def748bf2be559844b5290a5451f2334acde954093e3271ba39a6326839c` before apply and remained identical on post-apply verification.

## Validation and dry run

The existing seed-file validator was extended only for fields already supported by the models: store `status`, product `sku`, `compareAtPoisha`, active/draft/archived `status`, and `badges`. It also validates discount consistency, positive stock for active seed products, in-file category/store references, generated slug uniqueness, and per-store SKU uniqueness.

Results:

| Check | Result |
|---|---|
| Exact 15 main-category names; 45 flat subcategory entries | **PASS** |
| Category/store references resolve within seed file | **PASS** — 0 unresolved |
| Three products per flat category; 12 per main-category family | **PASS** |
| Generated category/store/product slug bases | **PASS** — no duplicates |
| Product SKUs | **PASS** — 180 unique |
| Integer positive poisha prices and sale-price consistency | **PASS** |
| Active status, stock, verified stores, supported badges | **PASS** |
| Image URL schema validation | **PASS** — 240 labelled placeholder URLs |
| Representative product image URL reachability | **PASS** — HTTP 200, `image/png` |
| Database-free dry run | **PASS** — validated 60 categories, 2 stores, 180 products; no DB contacted |
| Focused catalogue unit tests | **PASS** — 16 tests, 0 failures |
| Server TypeScript typecheck | **PASS** |
| Production apply | **PASS** — inserted the approved fixture; detailed counts below |

Dry-run output:

```text
seed-catalogue: dry-run valid; 60 categories (15 main, 45 flat subcategories), 2 stores, 180 products (active=180, draft=0, sale=30, featured=45, trending=45); unresolved references=0; insert-only apply skips existing matches; no database contacted
```

Image limitation: URLs are valid and a representative URL responded successfully, but they are text-labelled placeholders rather than actual product photography. No unrelated/random product image URLs were used.

## Pre-apply production baseline

After preparing the fixture, a read-only query using the backend’s authenticated Vercel production environment confirmed:

| Production collection | Existing total | State counts |
|---|---:|---|
| `categories` | 0 | No category documents |
| `stores` | 0 | No store documents |
| `products` | 0 | No product documents |

Candidate matches against this fixture were also zero: category slug matches 0, store slug matches 0, product SKU matches 0, and product name matches 0.

The read-only preflight immediately before apply confirmed this same baseline and zero candidate collisions. The environment was `production`, the database was `freshfly`, and the MongoDB target was Atlas.

## Step 02B production apply

The explicitly approved, documented gated command was executed exactly as follows:

```sh
cd FreshFly-server
vercel env run --environment production -- sh -c 'host=$(node -p "new URL(process.env.MONGODB_URI).host"); npx tsx src/scripts/seed-catalogue.ts seeds/dummy-catalogue-v1.json --apply --allow-production --confirm-target="freshfly@${host}"'
```

The script's safety checks passed: the command sourced the production Vercel environment, derived the exact confirmation from the configured MongoDB host without printing the URI, and the preflight confirmed the expected Atlas `freshfly` database. The fixture dry run immediately before apply still validated 60 categories, 2 stores, and 180 products.

Seeder result:

```text
seed-catalogue: done; categories inserted=60, skipped=0; stores inserted=2, skipped=0; products inserted=180, skipped=0; updated=0
```

| Collection | Inserted | Skipped | Failed | Updated | Deleted |
|---|---:|---:|---:|---:|---:|
| Categories | 60 | 0 | 0 | 0 | 0 |
| Stores | 2 | 0 | 0 | 0 | 0 |
| Products | 180 | 0 | 0 | 0 | 0 |
| **Total** | **242** | **0** | **0** | **0** | **0** |

The command exited successfully. The process emitted timestamp `2026-12-24T19:49:08.345Z`.

## Read-only post-apply verification

The post-apply database audit connected to production `freshfly` on Atlas and verified the expected fixture identities by slug/SKU and marker fields. Comparisons used stable keys rather than relying on MongoDB result order.

| Production collection | Final total | Verified seed records |
|---|---:|---:|
| `categories` | 60 | 60: 15 exact main categories + 45 flat subcategories; all active |
| `stores` | 2 | 2: both verified and have the `[FreshFly seed: dummy-catalogue-v1]` description marker |
| `products` | 180 | 180: all have the `FFDEMO-V1-` SKU prefix and `active` status |

Additional read-only checks:

- **Sale:** 30; each has `compareAtPoisha > pricePoisha` and the `sale` badge.
- **Featured:** 45; **trending:** 45.
- **Visibility/references:** all 180 products have positive available stock, an active category reference, and a non-suspended store reference.
- **Category distribution:** each of the 15 main-category families has 12 products.
- **Markers/identity:** all 60 categories match fixture name, slug, sort order, and active state; both stores match fixture name/status/description marker; all 180 product SKUs, names, prices, badges, statuses, and category/store references match the fixture.
- **Duplicates among seeded records:** 0 duplicate category slugs, store slugs, product SKUs, product slugs, or store+product-name identities.
- **Final collection totals:** categories 60, stores 2, products 180.

### Public catalogue API

Read-only production HTTP requests from `https://fresh-fly.vercel.app` all returned HTTP 200, `success: true`, and the expected CORS origin/credentials:

| Endpoint | Result |
|---|---|
| `GET /api/v1/categories` | 60 active categories |
| `GET /api/v1/stores?limit=100` | 2 verified stores |
| `GET /api/v1/products?page=1&limit=100` | 100 active, in-stock products; total 180 |
| `GET /api/v1/products?page=2&limit=100` | 80 active, in-stock products; total 180 |
| `GET /api/v1/products?sale=1&limit=100` | 30 valid sale products; total 30 |

Across both public product pages the API returned 45 featured and 45 trending badges, matching the database counts.

**Partial failures:** none. A first diagnostic category comparison was order-dependent and produced a false negative; the follow-up read-only check matched all category records by slug and confirmed the expected sort orders and marker bands. **Known limitation:** the product images remain labelled placeholders, not actual product photography.

## Files changed for preparation

- Added `FreshFly-server/seeds/dummy-catalogue-v1.json`.
- Extended `FreshFly-server/src/scripts/seed-catalogue.ts` to validate and insert already-supported sale, status, SKU, badge, and store-status fields.
- Extended `FreshFly-server/src/scripts/seed-safety.ts` with a production opt-in requiring exact environment/database/Atlas-host confirmation.
- Updated `FreshFly-server/tests/unit/catalogue.test.ts` for the prepared fixture and safety checks.
- Added this report. No MongoDB model/schema or Vercel setting changed; only the 242 explicitly approved records were inserted. No unrelated production records were updated or deleted.

**Step 02B complete.** Stop here; do not begin Step 03 without a separate instruction.
