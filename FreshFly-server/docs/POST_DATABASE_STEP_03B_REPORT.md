# FreshFly — Post-Database Step 03B Report
## Cart & Wishlist Integration

- **Date:** 2026-12-24
- **Inputs:** Step 01/02/03A reports, centralized API client/endpoints, actual backend
  cart/wishlist routes, validators, and DTO services (`cart.service.ts`, `pricing.service.ts`,
  `wishlist.service.ts`). No backend code was modified.
- **Scope:** Cart retrieval/add/update/remove/clear/coupon/merge and wishlist
  retrieval/add/remove, plus their pages. Checkout, orders, payment, admin, and store-manager
  were **not** modified. Full test suite was not run.

---

## 1. Integrated features

| Feature | Where |
|---|---|
| Server-backed cart state | `src/lib/cart-provider.tsx` rewritten; `src/lib/cart-context.ts` extended (backward-compatible additions); new `src/lib/cart-api.ts` (DTOs + fetchers + pure record adapters) |
| Cart page | `src/views/CartPage.tsx` rewritten on server DTOs (lines, authoritative totals, coupon apply/remove, unavailable-line handling) |
| Wishlist page | `src/views/WishlistPage.tsx` rewritten on server DTOs (summary stats, search/sort, select/bulk-remove/undo, add-to-cart) |
| Add/toggle actions everywhere | Existing `useCart()` API preserved (`addItem`, `setQuantity`, `removeItem`, `clearCart`, `toggleWishlist`, `items`, `wishlist`, `count`, `popKey`, `hydrated`) so shop cards, product detail, home, navbar badge, and dashboard keep working; mutations now return `Promise<boolean>` |
| Product identity fix | `catalogue.ts` adapter: `Product.id` is now the server ObjectId and `Product.slug` carries the pretty URL slug (`ProductCard` links prefer slug). Required because cart/wishlist APIs accept **only** 24-hex ObjectIds — slugs are rejected server-side |
| Detail-page adds | `ProductDetailPage` sends one quantity-aware add (was a per-unit loop); `FrequentlyBoughtTogether` adds sequentially to avoid response races |

Synchronization: the single root `CartProvider` is the only store — Navbar badge, customer sidebar
badges, dashboard counts, shop/detail buttons, cart page, and wishlist page all read the same
server-derived state, so an add on any page is reflected everywhere without reloads.

## 2. Actual API endpoints used

Verified against `cart.routes.ts`/`cart.validator.ts`, `wishlist.routes.ts`, services, and pricing:

| Endpoint | Used for | Notes |
|---|---|---|
| `GET /api/v1/cart` | Initial/load cart | Returns `CartDto` (lines with `pricePoisha`, `lineSubtotalPoisha`, `purchasable`, `unavailableReason`; `subtotalPoisha`, `discountPoisha`, `deliveryFeePoisha`, `totalPoisha`, `coupon`, `itemCount`) |
| `POST /api/v1/cart/items` | Add item | Strict `{ productId: ObjectId, quantity }`; server rejects client prices/totals and over-stock quantities (409) |
| `PATCH /api/v1/cart/items/:productId` | Quantity update | `{ quantity }`; `0` removes server-side |
| `DELETE /api/v1/cart/items/:productId` | Remove line | |
| `DELETE /api/v1/cart` | Clear cart | Also clears coupon server-side |
| `POST /api/v1/cart/coupon` / `DELETE /api/v1/cart/coupon` | Apply/remove coupon on cart page | `{ code }`; result DTO carries applied state/reason/discount |
| `POST /api/v1/cart/merge` | Guest cart merged on sign-in | `{ items: [{productId, quantity}] }` → `{ cart, conflicts }` (stock-capped, conflicts surfaced) |
| `GET /api/v1/wishlist` | Wishlist load | `WishlistItemDto[]` in saved order, stock-out retained with `unavailable` flags |
| `POST /api/v1/wishlist/:productId` | Add (idempotent) | Returns the full updated wishlist |
| `DELETE /api/v1/wishlist/:productId` | Remove (idempotent) | Returns the full updated wishlist |

Totals/prices: exclusively server values. Cart page displays `subtotalPoisha`/`discountPoisha`/
`totalPoisha` converted poisha→taka for display only; unpurchasable lines are excluded from the
subtotal server-side and shown with their reason (out of stock, insufficient stock, store
suspended, unavailable). `deliveryFeePoisha` is `null` unless configured server-side, in which
case the page honestly shows "Calculated at checkout" instead of the previous invented ৳40/৳90 fees.
The shared `OrderSummary` (mock coupon/fees, also used by checkout) is no longer used by the cart
page; its summary was rebuilt inline in the same visual style from server totals.

## 3. Authentication behavior

- **Signed-in customers** (`role` absent/`customer` in the Better Auth session): cart + wishlist
  load on session start; all mutations are credentialed API calls adopting the returned DTO.
  Guest items collected before sign-in are merged once via `POST /cart/merge` (ObjectId items only;
  stock conflicts reported via `actionError`).
- **Guests:** cart additions are kept **in memory only** for the session (no localStorage) and merge
  on sign-in; the cart page resolves them against the public catalogue with clearly-labelled
  estimated totals and a sign-in prompt. Wishlist toggles redirect to `/login` — the backend has
  no guest-wishlist merge, so local hearts would have been silently lost.
- **Signed-in non-customers** (admin/store-manager): cart/wishlist routes are customer-only
  server-side, so the provider makes no API calls for those roles (no 403 noise) and keeps
  in-memory behaviour.
- **Mock-id guard:** product ids that are not 24-hex ObjectIds (still issued by not-yet-integrated
  mock features) never reach the API; they remain in the in-memory record so those untouched pages
  keep their previous behaviour without server rejections.
- **Failures:** mutations resolve `false` (never throw) and set `actionError` (e.g. out-of-stock
  conflicts) for pages to display; initial-load failures surface `cartError`/`wishlistError` with
  retry. On sign-out, server state is cleared/gated so a previous user's cart cannot leak into a
  guest view.

## 4. Removed mock functionality

- `cart-provider.tsx`: all `localStorage` reads/writes removed (`freshfly-cart`/`freshfly-wishlist`
  keys are now deleted on mount, never read or migrated — their contents were mock-slug demo data).
- `CartPage`: mock `linesFromCart`/`computeTotals`, hard-coded delivery fees, and client-side
  `FRESH10` coupon logic removed.
- `WishlistPage`: `PRODUCTS` mock catalogue, `WISHLIST_DEFAULT_IDS` seeding, `WISHLIST_META`
  ratings/notes, the hard-coded "Last updated 19 Dec 2026" line, and the category filter (no
  category field exists in the wishlist DTO) removed.
- No other feature's mock data was touched (checkout/orders/admin/store-manager/AI pages unchanged).

## 5. Validation results (focused only)

| Check | Result |
|---|---|
| `npx vitest run` on `cart-api.test.ts` + `catalogue.test.ts` + `api-client.test.ts` | **27/27 passed** — ObjectId guard, DTO record adapters, cart/wishlist endpoint methods/paths/payloads via the centralized client (mocked `fetch`), catalogue adapter regression (ObjectId id + slug) |
| `npm run typecheck` | **Passed** (exit 0) |
| `npx oxlint` on all touched files | **Passed** (exit 0; fixed a hook-naming false positive, a ref-during-render, and a set-state-in-effect warning in the provider) |
| `npm run build` | **Passed** — all routes build |

Not verified live: no browser↔backend runtime was exercised (tests mock `fetch`); a manual smoke
test (guest add → sign in → merge; customer add/update/remove; wishlist toggle) against a running
backend with active products is recommended.

## 6. Remaining blockers

1. **Checkout is still mock-backed** (out of scope this step): it resolves `items` against the mock
   catalogue, so real ObjectId cart items will appear as an empty checkout until the checkout/orders
   step consumes the server cart. Same for the assistant sidebar's mock line resolution.
2. **Cart-page recommendations strip** still renders the shared mock `Recommendations` component
   (also used by the untouched dashboard); wiring it to the catalogue API is a follow-up.
3. **Legacy local cart data is discarded, not migrated** — intentional (mock-slug demo data);
   guest items added during this session still merge on sign-in as designed.
4. **Runtime verification pending:** active seeded products are required for a meaningful live
   test (seed file products are `draft`), plus the Step-02 hosted-env checks.

---

**Step 03B status: complete.** Cart and wishlist are server-authoritative for customers, guest cart
merges on sign-in, and no authoritative data is stored in localStorage; stopped here without starting Step 03C.
