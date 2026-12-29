# FreshFly demo catalogue

The public storefront can run with a small, static demo catalogue without
calling the products, category, or store API. It is the default in local
development (`npm run dev`) and in production builds, so the bundled
`/images/products/*.jpg` photos render identically in both. Set
`NEXT_PUBLIC_DEMO_CATALOGUE=false` to opt out and use the backend catalogue.

## Enable locally

From `FreshFly-client/`, run:

```sh
npm run dev
```

No API server is needed to browse demo products, search/filter the catalogue,
view details, or use the in-memory demo cart. To explicitly force the backend
catalogue locally, set `NEXT_PUBLIC_DEMO_CATALOGUE=false` in
`FreshFly-client/.env.local` and restart the dev server.

## Enable on Vercel

Keep `FreshFly-client` as the Vercel project’s Root Directory. No demo
environment variable is required: the production build defaults to the demo
catalogue, and the 18 product photos under `public/images/products/` are
committed to Git and served by Vercel as static assets. To return a
deployment to the backend catalogue, set `NEXT_PUBLIC_DEMO_CATALOGUE=false`
in the desired Preview and/or Production environment scope, then create a
new build/deployment. Next.js embeds `NEXT_PUBLIC_` values at build time;
changing the variable does not update an already-built deployment.

The client also requires `NEXT_PUBLIC_API_BASE_URL` for production builds. Set
it to the deployed backend’s public origin (scheme + host only, no `/api` path).
The demo catalogue bypasses product/category/store REST calls, but auth and
other backend-connected features still use this URL. A working backend is
needed for those features; the demo disables checkout/order/payment actions.
No Vercel settings were changed and nothing was deployed as part of this work.

Set the demo variable to `false` in production (or locally) to return the
public storefront to the backend catalogue; any other value, or an unset
variable, keeps the demo default.

## Demo behavior and safety

- The 18 products, seven categories, and one demo store are defined in
  `src/lib/demo-catalogue.ts`; `DEMO_PRODUCT_IMAGES` is the authoritative
  product image map.
- Product and category photos are bundled under `public/images/products/`.
  Category tiles reuse relevant local product photos; no category image folder
  is required.
- Product detail, search, category/sale filtering, sorting, and cart quantity
  changes use the same local dataset.
- Synthetic, non-ObjectId product IDs keep cart and wishlist mutations in
  memory. The demo cart lasts only for the current browser session.
- Checkout, orders, payments, coupons, and demo reviews are intentionally
  disabled. Authentication remains as-is. The server, seed scripts, database,
  production catalogue, Cloudinary assets/credentials, and deployment settings
  are not part of this mode.

## Product inventory

| SKU | Product | Brand | Category | Price | Discount | Stock | Unit | Featured | Image |
|---|---|---|---|---:|---:|---:|---|:---:|---|
| FF-DEMO-001 | Fresh Tomatoes | FreshFly Harvest | Vegetables | ৳100 | 20% | 36 | 1 kg | Yes | `tomatoes.jpg` |
| FF-DEMO-002 | Baby Spinach | FreshFly Harvest | Vegetables | ৳65 | — | 20 | 250 g | Yes | `spinach.jpg` |
| FF-DEMO-003 | Fresh Broccoli | FreshFly Harvest | Vegetables | ৳90 | 10% | 18 | 500 g | No | `broccoli.jpg` |
| FF-DEMO-004 | Crisp Carrots | FreshFly Harvest | Vegetables | ৳55 | 15% | 24 | 500 g | No | `carrots.jpg` |
| FF-DEMO-005 | Ripe Avocado | Orchard Select | Fruits | ৳112 | 20% | 12 | 1 piece | Yes | `avocado.jpg` |
| FF-DEMO-006 | Sweet Strawberries | Orchard Select | Fruits | ৳180 | 20% | 14 | 250 g punnet | Yes | `strawberries.jpg` |
| FF-DEMO-007 | Fresh Red Apples | Orchard Select | Fruits | ৳240 | 20% | 26 | 1 kg | No | `apples.jpg` |
| FF-DEMO-008 | Sweet Oranges | Orchard Select | Fruits | ৳180 | — | 28 | 1 kg | No | `oranges.jpg` |
| FF-DEMO-009 | Fresh Orange Juice | Daily Press | Beverages | ৳165 | — | 17 | 1 L bottle | No | `orange-juice.jpg` |
| FF-DEMO-010 | Pasteurized Milk | Dhanmondi Dairy | Dairy & Eggs | ৳105 | 13% | 30 | 1 L | Yes | `milk.jpg` |
| FF-DEMO-011 | Farm Eggs | Dhanmondi Dairy | Dairy & Eggs | ৳160 | 20% | 22 | 12 pieces | No | `eggs.jpg` |
| FF-DEMO-012 | Farmhouse Cheese | Dhanmondi Dairy | Dairy & Eggs | ৳240 | — | 12 | 200 g | No | `cheese.jpg` |
| FF-DEMO-013 | Whole Wheat Bread | Daily Oven | Bakery | ৳90 | 10% | 15 | 400 g loaf | No | `bread.jpg` |
| FF-DEMO-014 | Butter Croissants | Daily Oven | Bakery | ৳150 | 17% | 9 | 4 pieces | No | `croissants.jpg` |
| FF-DEMO-015 | Raw Forest Honey | Sundarban Apiaries | Pantry Essentials | ৳320 | 20% | 10 | 340 g jar | Yes | `honey.jpg` |
| FF-DEMO-016 | Mixed Whole Grains | FreshFly Pantry | Pantry Essentials | ৳145 | — | 22 | 500 g pack | No | `grains.jpg` |
| FF-DEMO-017 | Extra Virgin Olive Oil | Harvest Table | Pantry Essentials | ৳390 | — | 16 | 250 ml bottle | No | `olive-oil.jpg` |
| FF-DEMO-018 | Fresh Salmon Fillet | FreshFly Seafood | Meat & Fish | ৳590 | 9% | 8 | 500 g | No | `salmon.jpg` |

Each record also includes a product description, explicit featured state, stock,
and compare-at price where discounted. Demo products are illustrative and do
not represent live inventory or offers.

## Image inventory and provenance

All 18 mapped images are local JPEGs. Nine reuse photo IDs already referenced
by the historical frontend mock; the old tomato ID returned 404 and the old
honey ID depicted watermelon, so both were replaced. A separate orange photo
was added. Seven are product-focused crops from checked-in Stitch category
photography:

- Legacy Unsplash photo IDs: avocado, tomatoes, milk, strawberries, broccoli,
  bread, orange juice, eggs, spinach, apples, honey, and oranges.
- Cropped checked-in Stitch sources: carrots (`deal-vegetables.jpg`), cheese
  (`cat-dairy.jpg`), croissants (`cat-bakery.jpg`), honey, grains and olive oil
  (`cat-pantry.jpg`), and salmon (`cat-meat.jpg`).

The runtime catalogue references only `/images/products/*.jpg`; it does not
load Unsplash or any other external image URL. The project’s existing image
source/license audit notes that historical stock and Stitch asset provenance
has not been fully verified. Keep these assets scoped to the demo and complete
the project’s rights review before treating them as approved production
product imagery.
