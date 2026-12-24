# FreshFly — Post-Database Step 03A Report
## Catalogue & Store API Integration

- **Date:** 2026-12-24
- **Inputs:** Step 01/02 reports, `api-client.ts`/`api-endpoints.ts`/`api-config.ts`,
  actual backend routes/services/validators for products, categories, stores, reviews, delivery.
- **Scope:** Product catalogue, product details, categories, store listing/selection only.
  Cart, wishlist, checkout, orders, admin, and store-manager features were **not** modified.
  All calls go through the centralized client/endpoints — no duplicate client, no hard-coded backend URLs,
  no invented endpoints or response fields. Full test suite was not run.

---

## 1. Integrated pages / components

| Surface | File(s) | What changed |
|---|---|---|
| Shop catalogue | `src/views/ShopPage.tsx`, `src/components/shop/ShopFilters.tsx` | Server-driven search/filter/sort/pagination; category pills from the API; store filter from verified stores (slug values); data-derived price bounds; real totals/pagination |
| Product detail | `src/views/ProductDetailPage.tsx`, `app/shop/[id]/page.tsx`, `src/components/product/{ProductTabs,DeliveryStoreCards,data}.tsx/.ts` | Real detail DTO, gallery from `images[]`, single server unit, real rating/reviews (+ signed-in review submission), bundle/related from the API, real store card, working delivery-coverage check |
| Home catalogue sections | `src/components/home/{FreshPicks,FlashSale,CategoryMarquee}.tsx` | Fresh Picks = recommended products; Flash Sale grid = sale/discount products; marquee = real categories |
| Adapter layer | `src/lib/catalogue.ts` (new), `src/lib/shop-data.ts` (comment + optional `storeSlug`) | Typed DTOs mirroring the server, the single poisha→taka/slug/name adapter, and all fetchers used above |

Design/UI was preserved: same layouts, cards, tabs, gallery, and section structure. The only visible
removals were invented data with no server equivalent — fake item counts on category cards, the
fabricated rating distribution and avocado story on the detail page, the invented store rating/location,
and the hard-coded "35–45 mins / free over ৳1,000" delivery estimate (replaced by the real coverage result).

## 2. Actual API endpoints used

Verified against `products.routes.ts` (+ `shopQuerySchema`), `categories.routes.ts`,
`stores.routes.ts` (`publicStoreQuerySchema`), `reviews.service.ts`, `delivery.routes.ts`:

| Endpoint | Used for | Request shape |
|---|---|---|
| `GET /api/v1/products` | Shop grid, price-bound derivation, Fresh Picks, Flash Sale, bundle/related picks | `q, category` (slug or id)`, sort` (`recommended\|price-asc\|price-desc\|newest\|discount`), `min/max` (**poisha** ints), `stores` (slug/id CSV), `sale=1`, `page`, `limit` — exactly the server `shopQuerySchema` |
| `GET /api/v1/products/:idOrSlug` | Product detail + metadata |Slug from catalogue links; response adds `relatedIds` |
| `GET /api/v1/products/:id/reviews` | Reviews tab (page 1, limit 20) | `page`, `limit` |
| `POST /api/v1/products/:id/reviews` | Signed-in review form | `{ rating: 1–5, comment? }`; 401/409 mapped to sign-in / already-reviewed messages |
| `GET /api/v1/categories` | Category pills, marquee, category-name resolution | Bare-array `data` (not paginated) |
| `GET /api/v1/stores` | Store filter options, header store count, detail store card (`q` lookup) | `q, area, page, limit`; verified stores only |
| `GET /api/v1/delivery/coverage` | "Check Availability" on the detail page | `?address=` → `{ covered, matchedArea, configured }`, reported verbatim including fail-closed unconfigured state |

Response adaptation (one place, `catalogue.ts`): `pricePoisha/100 → price`,
`compareAtPoisha → oldPrice` only when higher, `slug` as the public route id,
`categoryId →` display name via the categories list, `storeName/storeSlug` from the DTO summary,
first image (or the existing SVG placeholder), `createdAt → addedAt`. Detail rating uses the real
`ratingAvg/reviewCount` (omitted when zero); specs show real SKU/badges/nutrition when present.

## 3. Mock data removed

Removed **only from the integrated surfaces** above: `PRODUCTS`/`CATEGORIES`/`STORES`/`filterProducts`
client-side filtering in the shop, the static-params mock detail page, the hard-coded avocado
`DETAILS` story/reviews/bundle (`components/product/data.ts` is now types-only), invented store
metadata, home mock picks/sale products, and the marquee's hard-coded categories with fake counts.
`shop-data.ts` mock arrays remain for the not-yet-integrated features (cart/wishlist/checkout/orders,
admin, store-manager, AI) and were not modified beyond a header note and the optional `storeSlug` field.
Add-to-cart/wishlist buttons on catalogue cards still use the local `CartProvider`, as before —
server cart wiring is a later step, so locally-added real products will not yet resolve in the
mock-backed cart/checkout pages (see §6).

## 4. Loading / error handling

- **Loading:** shop grid and home sections show the existing `ProductCardSkeleton`s; category marquee
  shows a loading line; product detail shows `ProductDetailsSkeleton` (route `loading.tsx` unchanged).
  Requests are abortable and keyed by filter/page state.
- **Empty:** shop keeps the existing `EmptyState` with Clear Filters; home/detail sections show
  honest empty copy ("No products available yet" / "No reviews yet") when the API returns none.
- **Error:** shop uses the existing `ErrorState` with a working retry (re-runs the fetch); home and
  marquee sections show inline alert + retry; product detail distinguishes
  `NOT_FOUND` (→ real 404 page) from transport/server errors (→ `ErrorState` + retry), and reviews
  failures degrade to a reviews-tab alert without blocking the product. Delivery-check errors are
  shown inline under the form. No mock fallback is substituted on failure.

## 5. Validation results (focused only)

Run from `FreshFly-client/`; full suite not run, per instructions.

| Check | Result |
|---|---|
| `npx vitest run src/lib/__tests__/catalogue.test.ts src/lib/__tests__/api-client.test.ts` | **20/20 passed** — adapter (poisha math, compareAt/image/category rules), detail/review builders, category pills, and `fetchProducts` hitting `/api/v1/products` with the exact server query params (mocked `fetch`) |
| `npm run typecheck` | **Passed** (after fixing one `ShopApiQuery`→`ApiQuery` typing error in the fetcher) |
| `npx oxlint` on all touched files | **Passed** (exit 0, no findings; one `set-state-in-effect` warning resolved with the codebase's existing disable-comment pattern) |
| `npm run build` | **Passed** — all routes build; `/shop/[id]` is now dynamic (no mock SSG params), metadata is best-effort server-side |

Not verified live: no browser/backend runtime was exercised in this step (unit tests mock `fetch`;
the build does not call the catalogue APIs from the client). A manual smoke test against a running
backend with active seeded products is recommended.

## 6. Remaining issues

1. **Seeded catalogue is draft-only in `seeds/initial-catalogue.json`** — the public shop query only
   returns `active` products from non-suspended stores, so a freshly seeded DB per that file may show
   an (honest) empty shop until products are activated. Data seeding/activation is outside this step.
2. **Local cart/wishlist still key off catalogue slugs** — cards add to the existing `localStorage`
   cart, whose pages resolve against the remaining mock catalogue; real products added from the shop
   will not appear in cart/checkout until the server cart step. This is the pre-existing Step-03B+ boundary.
3. **Shop page size is capped at `limit=100` per fetch** (same page size the old UI effectively assumed);
   working prev/next pagination is wired via `meta`, but catalogue totals above 100 rely on the
   dedicated bounds fetch also being capped — acceptable for the current catalogue scale, revisit if it grows.
4. **Detail bundle/related picks are derived from the recommended list** — the API exposes no bundle
   endpoint and detail `relatedIds` are same-category ids; the UI keeps its bundle/related sections
   from recommended products excluding the current item, which approximates (not replicates) the old logic.
5. **Reviewer identity is not provided by the API** — reviews show date, stars, comment, and
   verified-purchase flag only; no names/avatars (none invented). Rating distribution bars were removed
   because the API only aggregates `ratingAvg`/`reviewCount`.
6. **Hosted-env/runtime verification still pending** (from Step 02): production
   `NEXT_PUBLIC_API_BASE_URL` on the client host and a live client↔server smoke test.

---

**Step 03A status: complete.** Catalogue, product detail, categories, and store selection now run on
the real `/api/v1/*` endpoints through the centralized client; stopped here without starting the next step.
