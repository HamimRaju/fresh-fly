# FreshFly — Step 03 Frontend Integration Test Report

**Audit date:** 2026-12-25  
**Scope:** Read-only audit of the production-backed home, shop, and product-detail catalogue flows.  
**Overall result:** **PASS WITH FOLLOW-UPS**

## Summary

The configured production API responds successfully with the expected FreshFly response envelopes and seeded catalogue counts. The deployed home, shop, and a valid product-detail route returned HTTP 200. Search, exact category-slug filtering, sorting, sale filtering, and pagination matched the API results. Focused frontend integration tests passed.

No broken route or API response-shape mismatch was observed. Follow-ups are presentation/data-quality limitations: seeded images are placeholders, the category response has no hierarchy, featured/trending badges are not surfaced in the UI, and the shop silently ignores category/store loading errors. These were not changed.

## Status by area

| Area | Status | Result |
|---|---|---|
| Home page | **PASS — caveat** | All 60 categories load from the API; the sale query returns valid discounted products; the first four recommended products include one `featured` and one `trending` item. The UI does not identify those badges, and the seeded images are placeholders. |
| Shop page | **PASS — caveat** | API counts, search, exact category/subcategory slug filters, sorting, and pagination work. A main category does not aggregate its flat subcategories. |
| Product details | **PASS — caveat** | Valid slug route and detail API return matching product, price, discount, stock-state, image, category, and store data. The page shows binary stock availability, not quantity. |
| Data integration | **PASS — follow-up** | Base URL, CORS, envelopes, DTO fields, and live requests match. Shop category/store request failures are swallowed instead of shown to the user. |
| Responsive UI | **PASS — static review only** | Responsive breakpoints are present for desktop, tablet, and mobile layouts. No real-browser viewport run was available in this audit. |

## Production API results

Read-only requests were made to the backend origin configured in `FreshFly-client/.env`: `https://freshfly-server-zeta.vercel.app`. Requests used public GET endpoints only.

| Request | Result |
|---|---|
| `GET /api/v1/categories` | HTTP 200; `success: true`; 60 category DTOs |
| `GET /api/v1/stores?page=1&limit=100` | HTTP 200; 2 stores; `meta.total: 2` |
| `GET /api/v1/products?page=1&limit=100` | HTTP 200; 100 items; `meta.total: 180`; `totalPages: 2` |
| `GET /api/v1/products?page=2&limit=100` | HTTP 200; 80 items; `meta.total: 180` |
| `GET /api/v1/products?sale=1&sort=discount&page=1&limit=4` | HTTP 200; 4 items; `meta.total: 30`; all four had `compareAtPoisha > pricePoisha` |
| `GET /api/v1/products?sort=recommended&page=1&limit=4` | HTTP 200; 4 items; includes one item tagged `featured` and one tagged `trending` |

Across all 180 fetched products, the API returned 30 `sale`, 45 `featured`, and 45 `trending` badges. Every product had a category reference, image URL, store name/slug, numeric stock values, boolean `inStock`, and a valid nonnegative price. All 60 categories had image URLs.

Additional behavior checks:

- Search `q=Pocket Tissue` returned one result: **Pocket Tissue 10 Packs**.
- Exact category filters returned results for both `fresh-produce` (3 products) and `fresh-produce-fruits` (3 products).
- `price-asc`, `price-desc`, and `discount` responses were monotonic in the requested ordering.
- Pagination with `limit=20`, pages 1 and 2, returned 20 distinct products per page with no overlap.
- The shop's initial 100-product price-bound sample had the same observed minimum/maximum as all 180 products: 2,500–280,000 poisha.

## Routes and product-detail checks

The deployed frontend returned HTTP 200 for `/`, `/shop?category=fresh-produce-fruits&q=apple&sort=price-asc`, and a valid `/shop/[slug]` route. The detail page response included the product name in its HTML and the expected metadata title.

Two live product detail API records were checked:

- **Pocket Tissue 10 Packs:** 5,500 poisha current price, 6,112 poisha compare-at price (10% rounded discount), stock 18, `inStock: true`, one image URL, and the Uttara store name/slug.
- **Reusable Shopping Bag:** 10,000 poisha, no compare-at price, stock 50, `inStock: true`, one image URL, and the Dhanmondi store name/slug.

Both detail requests returned HTTP 200, matched their list IDs, had valid category references, and included related product IDs. Two representative product-image URLs returned HTTP 200 to HEAD requests. This was a sample availability check, not an exhaustive check of every image URL.

## Exact issues and affected files/routes

| ID | Finding and cause | Affected files/routes |
|---|---|---|
| FFI-01 | **Seeded imagery is placeholder content, not product photography.** All 180 product image URLs and all 60 category image URLs use `placehold.co`. No broken URL was found in the two sampled product-image checks, but the served assets are generic labeled placeholders. | Product/category data; `/`, `/shop`, `/shop/[id]`. Seed context: `docs/DUMMY_CATALOGUE_SEED_REPORT.md`. |
| FFI-02 | **Featured/trending products are not visibly labeled or curated as such.** `FreshPicks` asks for the generic recommended sort; the live first four happen to include one item with each badge. `toProduct` drops DTO `badges`, and `Product`/`ProductCard` have no featured/trending badge display. | `src/components/home/FreshPicks.tsx`, `src/lib/catalogue.ts`, `src/lib/shop-data.ts`, `src/components/shop/ProductCard.tsx`; `/`. |
| FFI-03 | **Category hierarchy is not represented.** The seeded catalogue has 15 main categories and 45 flat subcategories, but `CategoryDto` has no parent field. The shop displays all 60 as peers, and the server applies an exact `categoryId` filter. Thus a parent slug returns its directly assigned products only (3 in the tested family), not the full family of 12. Individual subcategory slug filtering does work. | `FreshFly-server/src/modules/categories/categories.service.ts`, `FreshFly-server/src/modules/products/products.service.ts`, `src/lib/catalogue.ts`, `src/views/ShopPage.tsx`, `src/components/home/CategoryMarquee.tsx`; `/shop` and category links from `/`. |
| FFI-04 | **Shop category/store failures have no visible error state.** The initial `Promise.all` catch is intentionally empty; if either request fails, categories/stores remain unset while product results may still load. Product-fetch errors do have a retry state. | `src/views/ShopPage.tsx` (category/store loading effect); `/shop`. |
| FFI-05 | **Stock quantity is not shown in the product UI.** The API supplies `stockQty` and `availableQty`, but the UI adapter retains only `inStock`; the purchase panel shows “In Stock” / “Out of Stock.” The availability state is correctly based on the server boolean. | `src/lib/catalogue.ts`, `src/lib/shop-data.ts`, `src/components/product/ProductPurchasePanel.tsx`; `/shop/[id]`. |

FFI-01, FFI-02, FFI-03, and FFI-05 are data/presentation expectations to confirm; FFI-04 is an error-state robustness gap. No fixes were attempted. Any changes require owner approval.

## API handling and loading/error states

- `src/lib/api-config.ts` resolves the public `NEXT_PUBLIC_API_BASE_URL` to the backend origin and removes a mistaken `/api` suffix.
- `src/lib/api-client.ts` sends `credentials: "include"` and `cache: "no-store"`, unwraps `{ success: true, data }`, and validates `{ data, meta }` for list responses.
- Live responses matched these shapes: categories returned an array in `data`; product/store lists returned arrays plus pagination `meta`.
- A live request with Origin `https://fresh-fly.vercel.app` received HTTP 200, matching `Access-Control-Allow-Origin`, and `Access-Control-Allow-Credentials: true`.
- Category marquee, Fresh Picks, and Flash Sale have loading, empty, and error/retry branches. Shop products have loading, empty, and error/retry branches. Product detail has a skeleton, retryable error, and not-found handling; reviews and related products are secondary.
- The shop's category/store failures are the exception described in FFI-04.
- The client configuration file and live backend were checked. Vercel environment settings were not changed or re-read during this audit.

## Responsive review

Static inspection of the catalogue components found:

- **Mobile:** two-column shop product grid; horizontally scrollable category navigation; filters open in a mobile drawer; product detail collapses to one column and adds a sticky purchase bar.
- **Tablet:** toolbar and grid use medium breakpoints; home product cards and deal tiles increase to two/three columns.
- **Desktop:** shop uses a filter sidebar and multi-column grid; product detail uses a two-column layout; home categories, sale, and product sections expand at large breakpoints.

This is a source-level responsive review, not a visual browser test at fixed viewport sizes. The deployed pages' HTTP responses were checked, but client-side hydration and rendered layout were not inspected with browser automation.

## Focused tests

Ran only the two existing integration-focused files:

```text
./node_modules/.bin/vitest run src/lib/__tests__/catalogue.test.ts src/lib/__tests__/api-client.test.ts
Test Files  2 passed (2)
Tests       20 passed (20)
```

## Recommendation for Step 04

**Conditional GO.** Core catalogue transport and data mapping are working, public counts match the seeded catalogue, and no broken route or response-envelope mismatch was observed. Proceed to Step 04 only after deciding whether placeholder imagery, flat parent/subcategory behavior, and unlabelled featured/trending content are acceptable for the next step. If any are acceptance requirements, obtain approval and address them in a separate change before proceeding. Shop category/store error handling and numeric stock display can also be prioritized based on the intended UX.

**Audit integrity:** No application code, production MongoDB data, Vercel environment variables, seed data, or migrations were changed or run. The only intended repository addition is this report.
