# Product Image Audit & Mapping Plan

**Audit date:** 2026-12-25  
**Status:** Audit and solution proposal only — awaiting approval.  
**Scope:** Production product-image data, API contract, client rendering/configuration, storage readiness, and a one-to-one mapping for the 180 current products.

> No application code, production MongoDB records, hosted images, or Vercel settings were changed. Production inspection used public, read-only catalogue GET requests only. No seed or migration command was run.

## Executive finding

The production catalogue API currently returns **180 products**, each with exactly one image URL. All 180 URLs are unique, HTTPS URLs in the form <code>https://placehold.co/600x600/png?text=&lt;URL-encoded product name&gt;</code>. They are valid, labeled **PNG placeholders**, not grocery product photographs. The image field is present and the frontend's first-image mapping is correct; the known universal issue is placeholder content, not an absent API field or incorrect field name.

The 60 production category records also have <code>image</code> values, all pointing to labeled placeholders. Category pages/marquee therefore show placeholders rather than using their local category fallbacks.

A live read-only sample of five product image URLs returned HTTP 200 with <code>Content-Type: image/png</code>. This confirms that sample URLs resolve, not that every URL has been exhaustively checked or that the image content is suitable. The existing seed report also recorded a representative 200 response; neither result changes the placeholder root cause.

## 1. Audit method and current production data

Read-only requests to the configured backend origin <code>https://freshfly-server-zeta.vercel.app</code>:

- <code>GET /api/v1/categories</code> — 60 category DTOs.
- <code>GET /api/v1/products?page=1&amp;limit=100</code> — 100 products.
- <code>GET /api/v1/products?page=2&amp;limit=100</code> — 80 products; list total is 180.

The product records returned by these endpoints expose their current public product IDs, SKUs, names, category IDs, and image values. This report's map is keyed by both the live product ID and SKU. The IDs are included for identity verification only; no record was changed.

| Production check | Result |
|---|---:|
| Products returned | 180 |
| Product records without an image URL | 0 |
| Product records with exactly one URL | 180 |
| Unique product image URLs | 180 |
| Malformed/non-HTTPS/non-PNG-path product URLs in the response | 0 |
| Product URLs hosted by <code>placehold.co</code> | 180 |
| Sampled product image HEAD checks | 5/5 HTTP 200, <code>image/png</code> |
| Active category records / category image URLs | 60 / 60 |
| Category image URLs hosted by <code>placehold.co</code> | 60 |

**Format note:** the URL does not end in a conventional <code>.png</code> suffix because the format is specified by the <code>/600x600/png</code> path. That is a valid PNG endpoint shape; extension absence is not evidence of an invalid format. The response's success and image format do not make a placeholder a product photo. Full 180-URL network reachability was not tested.

The live catalogue is organized into 15 main-category families plus 45 flat subcategory records (60 total category records); it is not a nested category schema. Each family has 12 products. Existing production seed/audit documentation records the same 180 product identities and confirms that the image URLs originated as product-labelled placeholders.

## 2. Product schema and API image fields

### MongoDB model

<code>FreshFly-server/src/modules/products/products.model.ts</code> defines:

- <code>images: string[]</code>, with default <code>[]</code>.
- No separate <code>image</code>, <code>thumbnail</code>, brand, or image-asset metadata field on Product.
- The current model stores image URLs as plain strings; there is no provider/key abstraction.

The create/update validators in <code>src/modules/products/products.validator.ts</code> accept up to eight URL strings (Zod <code>.url()</code>, max 2048 characters); they do not establish licensing, provider ownership, object existence, image MIME type, or image-to-product relevance.

Categories are separate: <code>src/modules/categories/categories.model.ts</code> has one nullable <code>image: string</code> field. The seeded 60 category records use this field for their placeholder URLs.

### API response shape

<code>FreshFly-server/src/modules/products/products.service.ts</code> maps <code>doc.images</code> to <code>ProductDto.images</code> without renaming or filtering. Public list responses are <code>{ success: true, data: ProductDto[], meta: { page, limit, total, totalPages } }</code>; detail is <code>{ success: true, data: ProductDto &amp; { relatedIds } }</code>. Category DTOs expose <code>image: string | null</code>.

The UI adapter in <code>FreshFly-client/src/lib/catalogue.ts</code> correctly maps <code>dto.images[0]</code> to the shared product-card <code>image</code>; product details map every <code>dto.images</code> entry to the gallery. If the image array is empty, the adapter uses its existing local SVG fallback.

Adjacent API DTOs expose a singular <code>image: string | null</code> in cart/wishlist lines, derived from the current product's <code>images[0]</code>. Order items store a singular image snapshot at purchase time; existing order snapshots should remain immutable during a product-image refresh.

## 3. Frontend components and observed behavior

| Surface | Relevant files | Image behavior / finding |
|---|---|---|
| Shared product card | <code>src/components/shop/ProductCard.tsx</code> | Renders <code>product.image</code> with native <code>&lt;img&gt;</code>; lazy load and async decode. On image error it swaps to a generic gray SVG. A successful placeholder response never triggers this fallback. |
| Shop/category results | <code>src/views/ShopPage.tsx</code>, <code>src/components/shop/ProductCard.tsx</code> | Loads ProductDto records from the API, then uses the shared card. Category images in the shop UI use CategoryDto <code>image</code> values. |
| Product details | <code>src/views/ProductDetailPage.tsx</code>, <code>src/components/product/ProductGallery.tsx</code>, <code>src/lib/catalogue.ts</code> | The detail adapter maps all <code>images[]</code> into the gallery. The main gallery, thumbnails, and lightbox use native <code>&lt;img&gt;</code>; the gallery has no image <code>onError</code> fallback. An empty array gets the SVG URL, but a broken non-empty URL does not. |
| Home category section | <code>src/components/home/CategoryMarquee.tsx</code> | Uses API category <code>image</code> if truthy, then falls back to local Stitch category art for a small legacy slug set, then a generic local tile. Production placeholder URLs are truthy, so those fallbacks are bypassed. All 60 flat categories can be shown. |
| Fresh Picks / recommended cards | <code>src/components/home/FreshPicks.tsx</code> + shared <code>ProductCard</code> | Requests recommended products; image rendering is the same correct first-image mapping. Product-load skeleton/error states exist, but no per-image loading state. |
| Sale products | <code>src/components/home/FlashSale.tsx</code> + shared <code>ProductCard</code> | Requests <code>sale=1</code> and uses the same mapped product image. The separate promo carousel uses local Stitch campaign art, not product record images. |
| Featured / trending | <code>src/lib/catalogue.ts</code>, <code>src/lib/shop-data.ts</code>, <code>src/components/shop/ProductCard.tsx</code> | The API DTO includes <code>badges</code>, but <code>toProduct()</code> drops them and ProductCard has no featured/trending badge. Fresh Picks asks for generic recommended sort; no dedicated featured or trending product section was found. This is a curation/presentation gap, separate from the placeholder-image root cause. |
| Cart / wishlist / order lines | <code>FreshFly-server/src/modules/cart/cart.service.ts</code>, <code>FreshFly-server/src/modules/wishlist/wishlist.service.ts</code>, <code>FreshFly-server/src/modules/orders/orders.model.ts</code> | Cart and wishlist resolve the current first product image. Orders preserve an image snapshot; do not rewrite historical snapshots as part of this rollout. Some not-yet-integrated client areas still contain separate mock/Unsplash data. |

At the API-loading level, Shop, Fresh Picks, and Sale have product-card skeletons; Product Detail has a page skeleton. These are not image-download placeholders. Product cards have a fallback only after an image error; ProductGallery and CategoryMarquee lack equivalent image-error handling. These should be covered in any separately approved frontend implementation.

## 4. Next.js image configuration and remote hosts

<code>FreshFly-client/next.config.ts</code> currently only pins the Turbopack root. There is no <code>images.remotePatterns</code> or <code>images.domains</code> allowlist. Product/category UI uses native <code>&lt;img&gt;</code> tags, not <code>next/image</code>; therefore Next's remote image allowlist is **not** what blocks the current product URLs. Product images also do not currently use Next Image optimization. If the approved implementation switches product assets to <code>next/image</code>, the new FreshFly-owned CDN origin must be explicitly restricted in <code>remotePatterns</code> and the installed Next.js guidance should be consulted before changing the config.

## 5. Image storage/CDN readiness

No product upload/storage integration or image CDN is configured in the inspected server code. <code>FreshFly-server/src/config/env.ts</code> has optional <code>STORAGE_BUCKET</code>, <code>STORAGE_ACCESS_KEY</code>, and <code>STORAGE_SECRET_KEY</code> placeholders, but the inspected application has no storage adapter, upload route, provider SDK, public asset base URL, endpoint/region configuration, or upload workflow. No secret values were read or recorded.

The existing backend architecture and integration docs recommend an **S3-compatible object store** and explicitly reject local disk as a Vercel-safe persistence solution. Recommended direction:

1. Select an S3-compatible object store and serve public catalogue assets through a FreshFly-owned CDN/custom hostname (provider choice and hosting configuration require owner approval).
2. Keep credentials and upload authorization on the server only. Product photos should be immutable objects with stable product-ID-based keys and a source/license manifest; do not rely on Unsplash, Placehold, or other hotlinks as the production source of truth.
3. Keep the current <code>images: string[]</code> API contract for the first image set; storing CDN URLs does not require replacing product IDs or unrelated product fields. Add a storage-key/metadata abstraction only if separately approved and needed for future uploads.
4. Store high-quality originals and deliver optimized WebP (optionally AVIF) responsive renditions through the CDN, or use Next Image optimization after allowlisting only the owned CDN hostname. Provide explicit card/detail responsive sizes.

## 6. Recommended sourcing and visual standard

- Prefer actual product photography supplied by the vendor/retailer with documented permission, or commissioned photography of the actual item. Where a suitably exact generic item is available, use a stock asset only when the license explicitly permits commercial ecommerce use; retain the license, source URL, attribution requirement, and acquisition date in the manifest.
- Do not use a generic category shot in place of the item. Do not reuse the same file for unrelated products or for separate size/variant SKUs. Visually review the 180-item mapping before publishing.
- Use consistent square ecommerce framing, neutral warm-white background, soft realistic studio shadow, centered full item, crisp detail, consistent color treatment, and no distracting props. Produce a high-resolution source sufficient for detail view and optimized responsive derivatives.
- Show the actual item/commodity and accurate type/size cues. Only show manufacturer packaging when it is the real product package and rights/authorization are established. Otherwise use the unbranded real item or a simple neutral, unlabelled container; never invent a brand, label, logo, or claim that a generic image depicts a genuine branded SKU.
- Provide meaningful alt text from the actual product name; mark any purely decorative marketing art as decorative. Maintain an explicit image loading state and a local, neutral fallback that cannot recursively fail.

## 7. Complete production product-to-image mapping plan

There is one required primary asset for each production product (180 total). Each row below maps the current public Product ID and SKU to a unique planned object key. The row's exact product name and assigned category define the photo subject; the photography standard in §6 applies to every row. Object keys are a proposal only—the CDN hostname/provider has not been selected and no assets have been acquired or uploaded.

The unique ID-derived path prevents collisions and keeps image identity separate from SKU/name edits. The eventual backfill should set only the existing product <code>images</code> field to the approved CDN URL for the matching current Product ID after rechecking the Product ID + SKU + category/store references. It must not change name, SKU, price, stock, category, store, or product ID.

### Staples & Grains

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771300e85037dddfda13</code> | <code>FFDEMO-V1-0001</code> | Chinigura Aromatic Rice 1 kg | Staples & Grains | <code>products/6b2d771300e85037dddfda13/main.webp</code> |
| <code>6b2d771300e85037dddfda14</code> | <code>FFDEMO-V1-0002</code> | Kalijira Rice 1 kg | Staples & Grains | <code>products/6b2d771300e85037dddfda14/main.webp</code> |
| <code>6b2d771300e85037dddfda15</code> | <code>FFDEMO-V1-0003</code> | Brown Rice 1 kg | Staples & Grains | <code>products/6b2d771300e85037dddfda15/main.webp</code> |
| <code>6b2d771300e85037dddfda16</code> | <code>FFDEMO-V1-0004</code> | Miniket Rice 5 kg | Staples & Grains — Rice & Aromatic Rice | <code>products/6b2d771300e85037dddfda16/main.webp</code> |
| <code>6b2d771400e85037dddfda17</code> | <code>FFDEMO-V1-0005</code> | Nazirshail Rice 5 kg | Staples & Grains — Rice & Aromatic Rice | <code>products/6b2d771400e85037dddfda17/main.webp</code> |
| <code>6b2d771400e85037dddfda18</code> | <code>FFDEMO-V1-0006</code> | Basmati Rice 1 kg | Staples & Grains — Rice & Aromatic Rice | <code>products/6b2d771400e85037dddfda18/main.webp</code> |
| <code>6b2d771400e85037dddfda19</code> | <code>FFDEMO-V1-0007</code> | Masoor Dal 1 kg | Staples & Grains — Lentils & Pulses | <code>products/6b2d771400e85037dddfda19/main.webp</code> |
| <code>6b2d771400e85037dddfda1a</code> | <code>FFDEMO-V1-0008</code> | Mung Dal 1 kg | Staples & Grains — Lentils & Pulses | <code>products/6b2d771400e85037dddfda1a/main.webp</code> |
| <code>6b2d771400e85037dddfda1b</code> | <code>FFDEMO-V1-0009</code> | Kabuli Chickpeas 1 kg | Staples & Grains — Lentils & Pulses | <code>products/6b2d771400e85037dddfda1b/main.webp</code> |
| <code>6b2d771400e85037dddfda1c</code> | <code>FFDEMO-V1-0010</code> | Whole Wheat Atta 2 kg | Staples & Grains — Flour, Atta & Grains | <code>products/6b2d771400e85037dddfda1c/main.webp</code> |
| <code>6b2d771500e85037dddfda1d</code> | <code>FFDEMO-V1-0011</code> | Maida Flour 1 kg | Staples & Grains — Flour, Atta & Grains | <code>products/6b2d771500e85037dddfda1d/main.webp</code> |
| <code>6b2d771500e85037dddfda1e</code> | <code>FFDEMO-V1-0012</code> | Suji Semolina 500 g | Staples & Grains — Flour, Atta & Grains | <code>products/6b2d771500e85037dddfda1e/main.webp</code> |

### Fresh Produce

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771500e85037dddfda1f</code> | <code>FFDEMO-V1-0013</code> | Local Potato 1 kg | Fresh Produce | <code>products/6b2d771500e85037dddfda1f/main.webp</code> |
| <code>6b2d771500e85037dddfda20</code> | <code>FFDEMO-V1-0014</code> | Red Onion 1 kg | Fresh Produce | <code>products/6b2d771500e85037dddfda20/main.webp</code> |
| <code>6b2d771500e85037dddfda21</code> | <code>FFDEMO-V1-0015</code> | Ripe Tomato 1 kg | Fresh Produce | <code>products/6b2d771500e85037dddfda21/main.webp</code> |
| <code>6b2d771600e85037dddfda22</code> | <code>FFDEMO-V1-0016</code> | Carrot 1 kg | Fresh Produce — Vegetables | <code>products/6b2d771600e85037dddfda22/main.webp</code> |
| <code>6b2d771600e85037dddfda23</code> | <code>FFDEMO-V1-0017</code> | Eggplant 1 kg | Fresh Produce — Vegetables | <code>products/6b2d771600e85037dddfda23/main.webp</code> |
| <code>6b2d771600e85037dddfda24</code> | <code>FFDEMO-V1-0018</code> | Cucumber 1 kg | Fresh Produce — Vegetables | <code>products/6b2d771600e85037dddfda24/main.webp</code> |
| <code>6b2d771600e85037dddfda25</code> | <code>FFDEMO-V1-0019</code> | Green Papaya 1 kg | Fresh Produce — Fruits | <code>products/6b2d771600e85037dddfda25/main.webp</code> |
| <code>6b2d771600e85037dddfda26</code> | <code>FFDEMO-V1-0020</code> | Red Apple 1 kg | Fresh Produce — Fruits | <code>products/6b2d771600e85037dddfda26/main.webp</code> |
| <code>6b2d771600e85037dddfda27</code> | <code>FFDEMO-V1-0021</code> | Sweet Orange 1 kg | Fresh Produce — Fruits | <code>products/6b2d771600e85037dddfda27/main.webp</code> |
| <code>6b2d771700e85037dddfda28</code> | <code>FFDEMO-V1-0022</code> | Green Chili 250 g | Fresh Produce — Herbs & Spices | <code>products/6b2d771700e85037dddfda28/main.webp</code> |
| <code>6b2d771700e85037dddfda29</code> | <code>FFDEMO-V1-0023</code> | Fresh Ginger 500 g | Fresh Produce — Herbs & Spices | <code>products/6b2d771700e85037dddfda29/main.webp</code> |
| <code>6b2d771700e85037dddfda2a</code> | <code>FFDEMO-V1-0024</code> | Coriander Leaves 1 bunch | Fresh Produce — Herbs & Spices | <code>products/6b2d771700e85037dddfda2a/main.webp</code> |

### Dairy & Bakery

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771700e85037dddfda2b</code> | <code>FFDEMO-V1-0025</code> | Pasteurized Milk 1 L | Dairy & Bakery | <code>products/6b2d771700e85037dddfda2b/main.webp</code> |
| <code>6b2d771700e85037dddfda2c</code> | <code>FFDEMO-V1-0026</code> | Farm Eggs 12 pcs | Dairy & Bakery | <code>products/6b2d771700e85037dddfda2c/main.webp</code> |
| <code>6b2d771800e85037dddfda2d</code> | <code>FFDEMO-V1-0027</code> | Deshi Ghee 200 g | Dairy & Bakery | <code>products/6b2d771800e85037dddfda2d/main.webp</code> |
| <code>6b2d771800e85037dddfda2e</code> | <code>FFDEMO-V1-0028</code> | UHT Milk 1 L | Dairy & Bakery — Milk & Cream | <code>products/6b2d771800e85037dddfda2e/main.webp</code> |
| <code>6b2d771800e85037dddfda2f</code> | <code>FFDEMO-V1-0029</code> | Full Cream Milk Powder 500 g | Dairy & Bakery — Milk & Cream | <code>products/6b2d771800e85037dddfda2f/main.webp</code> |
| <code>6b2d771800e85037dddfda30</code> | <code>FFDEMO-V1-0030</code> | Fresh Cream 200 ml | Dairy & Bakery — Milk & Cream | <code>products/6b2d771800e85037dddfda30/main.webp</code> |
| <code>6b2d771800e85037dddfda31</code> | <code>FFDEMO-V1-0031</code> | Mishti Doi 500 g | Dairy & Bakery — Yogurt, Cheese & Butter | <code>products/6b2d771800e85037dddfda31/main.webp</code> |
| <code>6b2d771800e85037dddfda32</code> | <code>FFDEMO-V1-0032</code> | Cheese Slices 200 g | Dairy & Bakery — Yogurt, Cheese & Butter | <code>products/6b2d771800e85037dddfda32/main.webp</code> |
| <code>6b2d771900e85037dddfda33</code> | <code>FFDEMO-V1-0033</code> | Salted Butter 200 g | Dairy & Bakery — Yogurt, Cheese & Butter | <code>products/6b2d771900e85037dddfda33/main.webp</code> |
| <code>6b2d771900e85037dddfda34</code> | <code>FFDEMO-V1-0034</code> | White Bread 400 g | Dairy & Bakery — Bread & Bakery | <code>products/6b2d771900e85037dddfda34/main.webp</code> |
| <code>6b2d771900e85037dddfda35</code> | <code>FFDEMO-V1-0035</code> | Brown Bread 400 g | Dairy & Bakery — Bread & Bakery | <code>products/6b2d771900e85037dddfda35/main.webp</code> |
| <code>6b2d771900e85037dddfda36</code> | <code>FFDEMO-V1-0036</code> | Burger Buns 4 pcs | Dairy & Bakery — Bread & Bakery | <code>products/6b2d771900e85037dddfda36/main.webp</code> |

### Frozen & Ready-to-Cook

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771900e85037dddfda37</code> | <code>FFDEMO-V1-0037</code> | Frozen Chicken Sausages 250 g | Frozen & Ready-to-Cook | <code>products/6b2d771900e85037dddfda37/main.webp</code> |
| <code>6b2d771900e85037dddfda38</code> | <code>FFDEMO-V1-0038</code> | Frozen Mixed Vegetables 500 g | Frozen & Ready-to-Cook | <code>products/6b2d771900e85037dddfda38/main.webp</code> |
| <code>6b2d771a00e85037dddfda39</code> | <code>FFDEMO-V1-0039</code> | Frozen Tilapia Fillets 500 g | Frozen & Ready-to-Cook | <code>products/6b2d771a00e85037dddfda39/main.webp</code> |
| <code>6b2d771a00e85037dddfda3a</code> | <code>FFDEMO-V1-0040</code> | Plain Frozen Paratha 20 pcs | Frozen & Ready-to-Cook — Frozen Paratha & Breads | <code>products/6b2d771a00e85037dddfda3a/main.webp</code> |
| <code>6b2d771a00e85037dddfda3b</code> | <code>FFDEMO-V1-0041</code> | Lachha Paratha 10 pcs | Frozen & Ready-to-Cook — Frozen Paratha & Breads | <code>products/6b2d771a00e85037dddfda3b/main.webp</code> |
| <code>6b2d771a00e85037dddfda3c</code> | <code>FFDEMO-V1-0042</code> | Whole Wheat Paratha 10 pcs | Frozen & Ready-to-Cook — Frozen Paratha & Breads | <code>products/6b2d771a00e85037dddfda3c/main.webp</code> |
| <code>6b2d771a00e85037dddfda3d</code> | <code>FFDEMO-V1-0043</code> | Chicken Nuggets 500 g | Frozen & Ready-to-Cook — Frozen Snacks & Appetizers | <code>products/6b2d771a00e85037dddfda3d/main.webp</code> |
| <code>6b2d771b00e85037dddfda3e</code> | <code>FFDEMO-V1-0044</code> | Vegetable Samosa 10 pcs | Frozen & Ready-to-Cook — Frozen Snacks & Appetizers | <code>products/6b2d771b00e85037dddfda3e/main.webp</code> |
| <code>6b2d771b00e85037dddfda3f</code> | <code>FFDEMO-V1-0045</code> | Chicken Spring Rolls 10 pcs | Frozen & Ready-to-Cook — Frozen Snacks & Appetizers | <code>products/6b2d771b00e85037dddfda3f/main.webp</code> |
| <code>6b2d771b00e85037dddfda40</code> | <code>FFDEMO-V1-0046</code> | Chicken Breast 500 g | Frozen & Ready-to-Cook — Frozen Meat & Seafood | <code>products/6b2d771b00e85037dddfda40/main.webp</code> |
| <code>6b2d771b00e85037dddfda41</code> | <code>FFDEMO-V1-0047</code> | Peeled Shrimp 500 g | Frozen & Ready-to-Cook — Frozen Meat & Seafood | <code>products/6b2d771b00e85037dddfda41/main.webp</code> |
| <code>6b2d771b00e85037dddfda42</code> | <code>FFDEMO-V1-0048</code> | Basa Fish Fillet 500 g | Frozen & Ready-to-Cook — Frozen Meat & Seafood | <code>products/6b2d771b00e85037dddfda42/main.webp</code> |

### Snacks & Beverages

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771b00e85037dddfda43</code> | <code>FFDEMO-V1-0049</code> | Potato Chips 35 g | Snacks & Beverages | <code>products/6b2d771b00e85037dddfda43/main.webp</code> |
| <code>6b2d771c00e85037dddfda44</code> | <code>FFDEMO-V1-0050</code> | Chicken Instant Noodles 70 g | Snacks & Beverages | <code>products/6b2d771c00e85037dddfda44/main.webp</code> |
| <code>6b2d771c00e85037dddfda45</code> | <code>FFDEMO-V1-0051</code> | Milk Chocolate Bar 45 g | Snacks & Beverages | <code>products/6b2d771c00e85037dddfda45/main.webp</code> |
| <code>6b2d771c00e85037dddfda46</code> | <code>FFDEMO-V1-0052</code> | Chanachur 300 g | Snacks & Beverages — Chips, Biscuits & Sweets | <code>products/6b2d771c00e85037dddfda46/main.webp</code> |
| <code>6b2d771c00e85037dddfda47</code> | <code>FFDEMO-V1-0053</code> | Butter Biscuits 300 g | Snacks & Beverages — Chips, Biscuits & Sweets | <code>products/6b2d771c00e85037dddfda47/main.webp</code> |
| <code>6b2d771c00e85037dddfda48</code> | <code>FFDEMO-V1-0054</code> | Chocolate Wafer Pack 150 g | Snacks & Beverages — Chips, Biscuits & Sweets | <code>products/6b2d771c00e85037dddfda48/main.webp</code> |
| <code>6b2d771c00e85037dddfda49</code> | <code>FFDEMO-V1-0055</code> | Black Tea Leaves 200 g | Snacks & Beverages — Tea & Coffee | <code>products/6b2d771c00e85037dddfda49/main.webp</code> |
| <code>6b2d771d00e85037dddfda4a</code> | <code>FFDEMO-V1-0056</code> | Instant Coffee 100 g | Snacks & Beverages — Tea & Coffee | <code>products/6b2d771d00e85037dddfda4a/main.webp</code> |
| <code>6b2d771d00e85037dddfda4b</code> | <code>FFDEMO-V1-0057</code> | Green Tea 25 Bags | Snacks & Beverages — Tea & Coffee | <code>products/6b2d771d00e85037dddfda4b/main.webp</code> |
| <code>6b2d771d00e85037dddfda4c</code> | <code>FFDEMO-V1-0058</code> | Mango Fruit Drink 1 L | Snacks & Beverages — Juice & Soft Drinks | <code>products/6b2d771d00e85037dddfda4c/main.webp</code> |
| <code>6b2d771d00e85037dddfda4d</code> | <code>FFDEMO-V1-0059</code> | Orange Juice 1 L | Snacks & Beverages — Juice & Soft Drinks | <code>products/6b2d771d00e85037dddfda4d/main.webp</code> |
| <code>6b2d771d00e85037dddfda4e</code> | <code>FFDEMO-V1-0060</code> | Lemon Soft Drink 1 L | Snacks & Beverages — Juice & Soft Drinks | <code>products/6b2d771d00e85037dddfda4e/main.webp</code> |

### Personal Care

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d771e00e85037dddfda4f</code> | <code>FFDEMO-V1-0061</code> | Daily Care Shampoo 180 ml | Personal Care | <code>products/6b2d771e00e85037dddfda4f/main.webp</code> |
| <code>6b2d771e00e85037dddfda50</code> | <code>FFDEMO-V1-0062</code> | Moisturizing Bath Soap 100 g | Personal Care | <code>products/6b2d771e00e85037dddfda50/main.webp</code> |
| <code>6b2d771e00e85037dddfda51</code> | <code>FFDEMO-V1-0063</code> | Fluoride Toothpaste 150 g | Personal Care | <code>products/6b2d771e00e85037dddfda51/main.webp</code> |
| <code>6b2d771e00e85037dddfda52</code> | <code>FFDEMO-V1-0064</code> | Coconut Hair Oil 200 ml | Personal Care — Hair Care | <code>products/6b2d771e00e85037dddfda52/main.webp</code> |
| <code>6b2d771e00e85037dddfda53</code> | <code>FFDEMO-V1-0065</code> | Hair Conditioner 180 ml | Personal Care — Hair Care | <code>products/6b2d771e00e85037dddfda53/main.webp</code> |
| <code>6b2d771e00e85037dddfda54</code> | <code>FFDEMO-V1-0066</code> | Anti-Dandruff Shampoo 180 ml | Personal Care — Hair Care | <code>products/6b2d771e00e85037dddfda54/main.webp</code> |
| <code>6b2d771f00e85037dddfda55</code> | <code>FFDEMO-V1-0067</code> | Moisturizing Cream 100 g | Personal Care — Skin Care & Bath | <code>products/6b2d771f00e85037dddfda55/main.webp</code> |
| <code>6b2d771f00e85037dddfda56</code> | <code>FFDEMO-V1-0068</code> | Body Lotion 200 ml | Personal Care — Skin Care & Bath | <code>products/6b2d771f00e85037dddfda56/main.webp</code> |
| <code>6b2d771f00e85037dddfda57</code> | <code>FFDEMO-V1-0069</code> | Gentle Face Wash 100 g | Personal Care — Skin Care & Bath | <code>products/6b2d771f00e85037dddfda57/main.webp</code> |
| <code>6b2d771f00e85037dddfda58</code> | <code>FFDEMO-V1-0070</code> | Soft Toothbrush 2 pcs | Personal Care — Oral Care & Hygiene | <code>products/6b2d771f00e85037dddfda58/main.webp</code> |
| <code>6b2d771f00e85037dddfda59</code> | <code>FFDEMO-V1-0071</code> | Mint Mouthwash 250 ml | Personal Care — Oral Care & Hygiene | <code>products/6b2d771f00e85037dddfda59/main.webp</code> |
| <code>6b2d771f00e85037dddfda5a</code> | <code>FFDEMO-V1-0072</code> | Sanitary Napkins 8 pcs | Personal Care — Oral Care & Hygiene | <code>products/6b2d771f00e85037dddfda5a/main.webp</code> |

### Household & Cleaning

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772000e85037dddfda5b</code> | <code>FFDEMO-V1-0073</code> | Laundry Detergent Powder 1 kg | Household & Cleaning | <code>products/6b2d772000e85037dddfda5b/main.webp</code> |
| <code>6b2d772000e85037dddfda5c</code> | <code>FFDEMO-V1-0074</code> | Dishwashing Liquid 500 ml | Household & Cleaning | <code>products/6b2d772000e85037dddfda5c/main.webp</code> |
| <code>6b2d772000e85037dddfda5d</code> | <code>FFDEMO-V1-0075</code> | Toilet Cleaner 500 ml | Household & Cleaning | <code>products/6b2d772000e85037dddfda5d/main.webp</code> |
| <code>6b2d772000e85037dddfda5e</code> | <code>FFDEMO-V1-0076</code> | Laundry Soap Bar 250 g | Household & Cleaning — Laundry Care | <code>products/6b2d772000e85037dddfda5e/main.webp</code> |
| <code>6b2d772000e85037dddfda5f</code> | <code>FFDEMO-V1-0077</code> | Fabric Softener 1 L | Household & Cleaning — Laundry Care | <code>products/6b2d772000e85037dddfda5f/main.webp</code> |
| <code>6b2d772000e85037dddfda60</code> | <code>FFDEMO-V1-0078</code> | Stain Remover 500 ml | Household & Cleaning — Laundry Care | <code>products/6b2d772000e85037dddfda60/main.webp</code> |
| <code>6b2d772100e85037dddfda61</code> | <code>FFDEMO-V1-0079</code> | Dishwashing Bar 200 g | Household & Cleaning — Dishwashing & Surface Cleaning | <code>products/6b2d772100e85037dddfda61/main.webp</code> |
| <code>6b2d772100e85037dddfda62</code> | <code>FFDEMO-V1-0080</code> | Multi-Surface Cleaner 500 ml | Household & Cleaning — Dishwashing & Surface Cleaning | <code>products/6b2d772100e85037dddfda62/main.webp</code> |
| <code>6b2d772100e85037dddfda63</code> | <code>FFDEMO-V1-0081</code> | Kitchen Degreaser 500 ml | Household & Cleaning — Dishwashing & Surface Cleaning | <code>products/6b2d772100e85037dddfda63/main.webp</code> |
| <code>6b2d772100e85037dddfda64</code> | <code>FFDEMO-V1-0082</code> | Toilet Tissue 4 Rolls | Household & Cleaning — Tissue & Household Essentials | <code>products/6b2d772100e85037dddfda64/main.webp</code> |
| <code>6b2d772100e85037dddfda65</code> | <code>FFDEMO-V1-0083</code> | Kitchen Towel 2 Rolls | Household & Cleaning — Tissue & Household Essentials | <code>products/6b2d772100e85037dddfda65/main.webp</code> |
| <code>6b2d772200e85037dddfda66</code> | <code>FFDEMO-V1-0084</code> | Garbage Bags 30 pcs | Household & Cleaning — Tissue & Household Essentials | <code>products/6b2d772200e85037dddfda66/main.webp</code> |

### Baby Care

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772200e85037dddfda67</code> | <code>FFDEMO-V1-0085</code> | Baby Diapers Medium 20 pcs | Baby Care | <code>products/6b2d772200e85037dddfda67/main.webp</code> |
| <code>6b2d772200e85037dddfda68</code> | <code>FFDEMO-V1-0086</code> | Baby Wipes 80 pcs | Baby Care | <code>products/6b2d772200e85037dddfda68/main.webp</code> |
| <code>6b2d772200e85037dddfda69</code> | <code>FFDEMO-V1-0087</code> | Baby Lotion 200 ml | Baby Care | <code>products/6b2d772200e85037dddfda69/main.webp</code> |
| <code>6b2d772200e85037dddfda6a</code> | <code>FFDEMO-V1-0088</code> | Newborn Diapers 20 pcs | Baby Care — Diapers & Wipes | <code>products/6b2d772200e85037dddfda6a/main.webp</code> |
| <code>6b2d772200e85037dddfda6b</code> | <code>FFDEMO-V1-0089</code> | Pants Diapers Large 20 pcs | Baby Care — Diapers & Wipes | <code>products/6b2d772200e85037dddfda6b/main.webp</code> |
| <code>6b2d772300e85037dddfda6c</code> | <code>FFDEMO-V1-0090</code> | Sensitive Baby Wipes 80 pcs | Baby Care — Diapers & Wipes | <code>products/6b2d772300e85037dddfda6c/main.webp</code> |
| <code>6b2d772300e85037dddfda6d</code> | <code>FFDEMO-V1-0091</code> | Rice Cereal 250 g | Baby Care — Baby Food & Feeding | <code>products/6b2d772300e85037dddfda6d/main.webp</code> |
| <code>6b2d772300e85037dddfda6e</code> | <code>FFDEMO-V1-0092</code> | Fruit Puree 120 g | Baby Care — Baby Food & Feeding | <code>products/6b2d772300e85037dddfda6e/main.webp</code> |
| <code>6b2d772300e85037dddfda6f</code> | <code>FFDEMO-V1-0093</code> | Baby Feeding Bottle 125 ml | Baby Care — Baby Food & Feeding | <code>products/6b2d772300e85037dddfda6f/main.webp</code> |
| <code>6b2d772300e85037dddfda70</code> | <code>FFDEMO-V1-0094</code> | Tear-Free Baby Shampoo 200 ml | Baby Care — Baby Bath & Care | <code>products/6b2d772300e85037dddfda70/main.webp</code> |
| <code>6b2d772300e85037dddfda71</code> | <code>FFDEMO-V1-0095</code> | Gentle Baby Wash 200 ml | Baby Care — Baby Bath & Care | <code>products/6b2d772300e85037dddfda71/main.webp</code> |
| <code>6b2d772400e85037dddfda72</code> | <code>FFDEMO-V1-0096</code> | Diaper Rash Cream 50 g | Baby Care — Baby Bath & Care | <code>products/6b2d772400e85037dddfda72/main.webp</code> |

### Sauces, Pickles & Canned Food

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772400e85037dddfda73</code> | <code>FFDEMO-V1-0097</code> | Tomato Ketchup 500 g | Sauces, Pickles & Canned Food | <code>products/6b2d772400e85037dddfda73/main.webp</code> |
| <code>6b2d772400e85037dddfda74</code> | <code>FFDEMO-V1-0098</code> | Soy Sauce 300 ml | Sauces, Pickles & Canned Food | <code>products/6b2d772400e85037dddfda74/main.webp</code> |
| <code>6b2d772400e85037dddfda75</code> | <code>FFDEMO-V1-0099</code> | Chili Sauce 250 g | Sauces, Pickles & Canned Food | <code>products/6b2d772400e85037dddfda75/main.webp</code> |
| <code>6b2d772400e85037dddfda76</code> | <code>FFDEMO-V1-0100</code> | Mayonnaise 250 g | Sauces, Pickles & Canned Food — Sauces & Condiments | <code>products/6b2d772400e85037dddfda76/main.webp</code> |
| <code>6b2d772500e85037dddfda77</code> | <code>FFDEMO-V1-0101</code> | Mustard Sauce 250 g | Sauces, Pickles & Canned Food — Sauces & Condiments | <code>products/6b2d772500e85037dddfda77/main.webp</code> |
| <code>6b2d772500e85037dddfda78</code> | <code>FFDEMO-V1-0102</code> | Oyster-Flavour Sauce 200 ml | Sauces, Pickles & Canned Food — Sauces & Condiments | <code>products/6b2d772500e85037dddfda78/main.webp</code> |
| <code>6b2d772500e85037dddfda79</code> | <code>FFDEMO-V1-0103</code> | Mango Pickle 400 g | Sauces, Pickles & Canned Food — Pickles & Chutneys | <code>products/6b2d772500e85037dddfda79/main.webp</code> |
| <code>6b2d772500e85037dddfda7a</code> | <code>FFDEMO-V1-0104</code> | Olive Pickle 400 g | Sauces, Pickles & Canned Food — Pickles & Chutneys | <code>products/6b2d772500e85037dddfda7a/main.webp</code> |
| <code>6b2d772500e85037dddfda7b</code> | <code>FFDEMO-V1-0105</code> | Tamarind Chutney 250 g | Sauces, Pickles & Canned Food — Pickles & Chutneys | <code>products/6b2d772500e85037dddfda7b/main.webp</code> |
| <code>6b2d772600e85037dddfda7c</code> | <code>FFDEMO-V1-0106</code> | Canned Sweet Corn 400 g | Sauces, Pickles & Canned Food — Canned & Packaged Food | <code>products/6b2d772600e85037dddfda7c/main.webp</code> |
| <code>6b2d772600e85037dddfda7d</code> | <code>FFDEMO-V1-0107</code> | Canned Tuna 185 g | Sauces, Pickles & Canned Food — Canned & Packaged Food | <code>products/6b2d772600e85037dddfda7d/main.webp</code> |
| <code>6b2d772600e85037dddfda7e</code> | <code>FFDEMO-V1-0108</code> | Baked Beans 420 g | Sauces, Pickles & Canned Food — Canned & Packaged Food | <code>products/6b2d772600e85037dddfda7e/main.webp</code> |

### Health & Organic Food

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772600e85037dddfda7f</code> | <code>FFDEMO-V1-0109</code> | Organic Brown Rice 1 kg | Health & Organic Food | <code>products/6b2d772600e85037dddfda7f/main.webp</code> |
| <code>6b2d772600e85037dddfda80</code> | <code>FFDEMO-V1-0110</code> | Raw Honey 250 g | Health & Organic Food | <code>products/6b2d772600e85037dddfda80/main.webp</code> |
| <code>6b2d772700e85037dddfda81</code> | <code>FFDEMO-V1-0111</code> | Chia Seeds 250 g | Health & Organic Food | <code>products/6b2d772700e85037dddfda81/main.webp</code> |
| <code>6b2d772700e85037dddfda82</code> | <code>FFDEMO-V1-0112</code> | Seedless Dates 500 g | Health & Organic Food — Organic Snacks & Honey | <code>products/6b2d772700e85037dddfda82/main.webp</code> |
| <code>6b2d772700e85037dddfda83</code> | <code>FFDEMO-V1-0113</code> | Rolled Oats 500 g | Health & Organic Food — Organic Snacks & Honey | <code>products/6b2d772700e85037dddfda83/main.webp</code> |
| <code>6b2d772700e85037dddfda84</code> | <code>FFDEMO-V1-0114</code> | Mixed Nuts 250 g | Health & Organic Food — Organic Snacks & Honey | <code>products/6b2d772700e85037dddfda84/main.webp</code> |
| <code>6b2d772700e85037dddfda85</code> | <code>FFDEMO-V1-0115</code> | Malted Drink Powder 400 g | Health & Organic Food — Health Drinks & Nutrition | <code>products/6b2d772700e85037dddfda85/main.webp</code> |
| <code>6b2d772700e85037dddfda86</code> | <code>FFDEMO-V1-0116</code> | Oral Saline Sachets 10 pcs | Health & Organic Food — Health Drinks & Nutrition | <code>products/6b2d772700e85037dddfda86/main.webp</code> |
| <code>6b2d772800e85037dddfda87</code> | <code>FFDEMO-V1-0117</code> | Multigrain Flour 1 kg | Health & Organic Food — Health Drinks & Nutrition | <code>products/6b2d772800e85037dddfda87/main.webp</code> |
| <code>6b2d772800e85037dddfda88</code> | <code>FFDEMO-V1-0118</code> | Organic Red Lentils 500 g | Health & Organic Food — Natural Pantry Staples | <code>products/6b2d772800e85037dddfda88/main.webp</code> |
| <code>6b2d772800e85037dddfda89</code> | <code>FFDEMO-V1-0119</code> | Pumpkin Seeds 200 g | Health & Organic Food — Natural Pantry Staples | <code>products/6b2d772800e85037dddfda89/main.webp</code> |
| <code>6b2d772800e85037dddfda8a</code> | <code>FFDEMO-V1-0120</code> | Flaxseed 250 g | Health & Organic Food — Natural Pantry Staples | <code>products/6b2d772800e85037dddfda8a/main.webp</code> |

### Kitchenware & Plastics

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772800e85037dddfda8b</code> | <code>FFDEMO-V1-0121</code> | Nonstick Frying Pan 24 cm | Kitchenware & Plastics | <code>products/6b2d772800e85037dddfda8b/main.webp</code> |
| <code>6b2d772900e85037dddfda8c</code> | <code>FFDEMO-V1-0122</code> | Stainless Steel Saucepan 2 L | Kitchenware & Plastics | <code>products/6b2d772900e85037dddfda8c/main.webp</code> |
| <code>6b2d772900e85037dddfda8d</code> | <code>FFDEMO-V1-0123</code> | Kitchen Knife 8 inch | Kitchenware & Plastics | <code>products/6b2d772900e85037dddfda8d/main.webp</code> |
| <code>6b2d772900e85037dddfda8e</code> | <code>FFDEMO-V1-0124</code> | Pressure Cooker 3 L | Kitchenware & Plastics — Cookware & Utensils | <code>products/6b2d772900e85037dddfda8e/main.webp</code> |
| <code>6b2d772900e85037dddfda8f</code> | <code>FFDEMO-V1-0125</code> | Silicone Spatula | Kitchenware & Plastics — Cookware & Utensils | <code>products/6b2d772900e85037dddfda8f/main.webp</code> |
| <code>6b2d772a00e85037dddfda90</code> | <code>FFDEMO-V1-0126</code> | Stainless Steel Ladle | Kitchenware & Plastics — Cookware & Utensils | <code>products/6b2d772a00e85037dddfda90/main.webp</code> |
| <code>6b2d772a00e85037dddfda91</code> | <code>FFDEMO-V1-0127</code> | Airtight Container Set 3 pcs | Kitchenware & Plastics — Food Storage & Plastics | <code>products/6b2d772a00e85037dddfda91/main.webp</code> |
| <code>6b2d772a00e85037dddfda92</code> | <code>FFDEMO-V1-0128</code> | Plastic Lunch Box | Kitchenware & Plastics — Food Storage & Plastics | <code>products/6b2d772a00e85037dddfda92/main.webp</code> |
| <code>6b2d772a00e85037dddfda93</code> | <code>FFDEMO-V1-0129</code> | Water Bottle 1 L | Kitchenware & Plastics — Food Storage & Plastics | <code>products/6b2d772a00e85037dddfda93/main.webp</code> |
| <code>6b2d772b00e85037dddfda94</code> | <code>FFDEMO-V1-0130</code> | Scrub Sponge 2 pcs | Kitchenware & Plastics — Kitchen Cleaning Tools | <code>products/6b2d772b00e85037dddfda94/main.webp</code> |
| <code>6b2d772b00e85037dddfda95</code> | <code>FFDEMO-V1-0131</code> | Stainless Steel Scrubber 2 pcs | Kitchenware & Plastics — Kitchen Cleaning Tools | <code>products/6b2d772b00e85037dddfda95/main.webp</code> |
| <code>6b2d772b00e85037dddfda96</code> | <code>FFDEMO-V1-0132</code> | Microfiber Cleaning Cloth 2 pcs | Kitchenware & Plastics — Kitchen Cleaning Tools | <code>products/6b2d772b00e85037dddfda96/main.webp</code> |

### Stationery

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772b00e85037dddfda97</code> | <code>FFDEMO-V1-0133</code> | A4 Exercise Notebook 80 Pages | Stationery | <code>products/6b2d772b00e85037dddfda97/main.webp</code> |
| <code>6b2d772c00e85037dddfda98</code> | <code>FFDEMO-V1-0134</code> | Ballpoint Pens 5 pcs | Stationery | <code>products/6b2d772c00e85037dddfda98/main.webp</code> |
| <code>6b2d772c00e85037dddfda99</code> | <code>FFDEMO-V1-0135</code> | A4 Printer Paper 500 Sheets | Stationery | <code>products/6b2d772c00e85037dddfda99/main.webp</code> |
| <code>6b2d772c00e85037dddfda9a</code> | <code>FFDEMO-V1-0136</code> | HB Pencils 10 pcs | Stationery — School & Office Supplies | <code>products/6b2d772c00e85037dddfda9a/main.webp</code> |
| <code>6b2d772c00e85037dddfda9b</code> | <code>FFDEMO-V1-0137</code> | Erasers 2 pcs | Stationery — School & Office Supplies | <code>products/6b2d772c00e85037dddfda9b/main.webp</code> |
| <code>6b2d772c00e85037dddfda9c</code> | <code>FFDEMO-V1-0138</code> | Geometry Box | Stationery — School & Office Supplies | <code>products/6b2d772c00e85037dddfda9c/main.webp</code> |
| <code>6b2d772d00e85037dddfda9d</code> | <code>FFDEMO-V1-0139</code> | A4 Notebook 200 Pages | Stationery — Writing & Paper | <code>products/6b2d772d00e85037dddfda9d/main.webp</code> |
| <code>6b2d772d00e85037dddfda9e</code> | <code>FFDEMO-V1-0140</code> | Sticky Notes 100 Sheets | Stationery — Writing & Paper | <code>products/6b2d772d00e85037dddfda9e/main.webp</code> |
| <code>6b2d772d00e85037dddfda9f</code> | <code>FFDEMO-V1-0141</code> | Envelopes 10 pcs | Stationery — Writing & Paper | <code>products/6b2d772d00e85037dddfda9f/main.webp</code> |
| <code>6b2d772d00e85037dddfdaa0</code> | <code>FFDEMO-V1-0142</code> | Wax Crayons 12 Colours | Stationery — Art & Craft Supplies | <code>products/6b2d772d00e85037dddfdaa0/main.webp</code> |
| <code>6b2d772d00e85037dddfdaa1</code> | <code>FFDEMO-V1-0143</code> | Colour Pencils 12 Colours | Stationery — Art & Craft Supplies | <code>products/6b2d772d00e85037dddfdaa1/main.webp</code> |
| <code>6b2d772d00e85037dddfdaa2</code> | <code>FFDEMO-V1-0144</code> | Glue Stick 20 g | Stationery — Art & Craft Supplies | <code>products/6b2d772d00e85037dddfdaa2/main.webp</code> |

### Pet Care

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d772e00e85037dddfdaa3</code> | <code>FFDEMO-V1-0145</code> | Dry Cat Food 1 kg | Pet Care | <code>products/6b2d772e00e85037dddfdaa3/main.webp</code> |
| <code>6b2d772e00e85037dddfdaa4</code> | <code>FFDEMO-V1-0146</code> | Dry Dog Food 1 kg | Pet Care | <code>products/6b2d772e00e85037dddfdaa4/main.webp</code> |
| <code>6b2d772e00e85037dddfdaa5</code> | <code>FFDEMO-V1-0147</code> | Tropical Fish Flakes 50 g | Pet Care | <code>products/6b2d772e00e85037dddfdaa5/main.webp</code> |
| <code>6b2d772e00e85037dddfdaa6</code> | <code>FFDEMO-V1-0148</code> | Clumping Cat Litter 5 kg | Pet Care — Cat Food & Litter | <code>products/6b2d772e00e85037dddfdaa6/main.webp</code> |
| <code>6b2d772e00e85037dddfdaa7</code> | <code>FFDEMO-V1-0149</code> | Wet Cat Food 80 g | Pet Care — Cat Food & Litter | <code>products/6b2d772e00e85037dddfdaa7/main.webp</code> |
| <code>6b2d772f00e85037dddfdaa8</code> | <code>FFDEMO-V1-0150</code> | Cat Scratching Toy | Pet Care — Cat Food & Litter | <code>products/6b2d772f00e85037dddfdaa8/main.webp</code> |
| <code>6b2d772f00e85037dddfdaa9</code> | <code>FFDEMO-V1-0151</code> | Dog Biscuits 500 g | Pet Care — Dog Food & Treats | <code>products/6b2d772f00e85037dddfdaa9/main.webp</code> |
| <code>6b2d772f00e85037dddfdaaa</code> | <code>FFDEMO-V1-0152</code> | Nylon Dog Leash | Pet Care — Dog Food & Treats | <code>products/6b2d772f00e85037dddfdaaa/main.webp</code> |
| <code>6b2d772f00e85037dddfdaab</code> | <code>FFDEMO-V1-0153</code> | Rubber Chew Toy | Pet Care — Dog Food & Treats | <code>products/6b2d772f00e85037dddfdaab/main.webp</code> |
| <code>6b2d772f00e85037dddfdaac</code> | <code>FFDEMO-V1-0154</code> | Pet Shampoo 200 ml | Pet Care — Pet Hygiene & Accessories | <code>products/6b2d772f00e85037dddfdaac/main.webp</code> |
| <code>6b2d772f00e85037dddfdaad</code> | <code>FFDEMO-V1-0155</code> | Pet Waste Bags 20 pcs | Pet Care — Pet Hygiene & Accessories | <code>products/6b2d772f00e85037dddfdaad/main.webp</code> |
| <code>6b2d773000e85037dddfdaae</code> | <code>FFDEMO-V1-0156</code> | Cat Litter Scoop | Pet Care — Pet Hygiene & Accessories | <code>products/6b2d773000e85037dddfdaae/main.webp</code> |

### Electrical & Basics

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d773000e85037dddfdaaf</code> | <code>FFDEMO-V1-0157</code> | LED Bulb 9 W | Electrical & Basics | <code>products/6b2d773000e85037dddfdaaf/main.webp</code> |
| <code>6b2d773000e85037dddfdab0</code> | <code>FFDEMO-V1-0158</code> | AA Batteries 4 pcs | Electrical & Basics | <code>products/6b2d773000e85037dddfdab0/main.webp</code> |
| <code>6b2d773000e85037dddfdab1</code> | <code>FFDEMO-V1-0159</code> | Extension Board 3 Sockets | Electrical & Basics | <code>products/6b2d773000e85037dddfdab1/main.webp</code> |
| <code>6b2d773000e85037dddfdab2</code> | <code>FFDEMO-V1-0160</code> | LED Bulb 12 W | Electrical & Basics — Bulbs & Batteries | <code>products/6b2d773000e85037dddfdab2/main.webp</code> |
| <code>6b2d773000e85037dddfdab3</code> | <code>FFDEMO-V1-0161</code> | Rechargeable Emergency Bulb 9 W | Electrical & Basics — Bulbs & Batteries | <code>products/6b2d773000e85037dddfdab3/main.webp</code> |
| <code>6b2d773100e85037dddfdab4</code> | <code>FFDEMO-V1-0162</code> | LED Night Light | Electrical & Basics — Bulbs & Batteries | <code>products/6b2d773100e85037dddfdab4/main.webp</code> |
| <code>6b2d773100e85037dddfdab5</code> | <code>FFDEMO-V1-0163</code> | USB-C Cable 1 m | Electrical & Basics — Cables & Small Electrical | <code>products/6b2d773100e85037dddfdab5/main.webp</code> |
| <code>6b2d773100e85037dddfdab6</code> | <code>FFDEMO-V1-0164</code> | Power Strip 4 Sockets | Electrical & Basics — Cables & Small Electrical | <code>products/6b2d773100e85037dddfdab6/main.webp</code> |
| <code>6b2d773100e85037dddfdab7</code> | <code>FFDEMO-V1-0165</code> | USB Wall Charger 2 A | Electrical & Basics — Cables & Small Electrical | <code>products/6b2d773100e85037dddfdab7/main.webp</code> |
| <code>6b2d773100e85037dddfdab8</code> | <code>FFDEMO-V1-0166</code> | Safety Matches 10 Boxes | Electrical & Basics — Household Basics | <code>products/6b2d773100e85037dddfdab8/main.webp</code> |
| <code>6b2d773200e85037dddfdab9</code> | <code>FFDEMO-V1-0167</code> | Mosquito Coils 10 pcs | Electrical & Basics — Household Basics | <code>products/6b2d773200e85037dddfdab9/main.webp</code> |
| <code>6b2d773200e85037dddfdaba</code> | <code>FFDEMO-V1-0168</code> | Kitchen Gas Lighter | Electrical & Basics — Household Basics | <code>products/6b2d773200e85037dddfdaba/main.webp</code> |

### Seasonal & Misc

| Current product ID | SKU | Product / individual photo subject | Current assigned category | Proposed object key |
|---|---|---|---|---|
| <code>6b2d773200e85037dddfdabb</code> | <code>FFDEMO-V1-0169</code> | Vermicelli Semai 500 g | Seasonal & Misc | <code>products/6b2d773200e85037dddfdabb/main.webp</code> |
| <code>6b2d773200e85037dddfdabc</code> | <code>FFDEMO-V1-0170</code> | Sheer Khurma Mix 300 g | Seasonal & Misc | <code>products/6b2d773200e85037dddfdabc/main.webp</code> |
| <code>6b2d773200e85037dddfdabd</code> | <code>FFDEMO-V1-0171</code> | Date Palm Jaggery 500 g | Seasonal & Misc | <code>products/6b2d773200e85037dddfdabd/main.webp</code> |
| <code>6b2d773200e85037dddfdabe</code> | <code>FFDEMO-V1-0172</code> | Fine Vermicelli 500 g | Seasonal & Misc — Ramadan & Eid Essentials | <code>products/6b2d773200e85037dddfdabe/main.webp</code> |
| <code>6b2d773300e85037dddfdabf</code> | <code>FFDEMO-V1-0173</code> | Roasted Vermicelli 500 g | Seasonal & Misc — Ramadan & Eid Essentials | <code>products/6b2d773300e85037dddfdabf/main.webp</code> |
| <code>6b2d773300e85037dddfdac0</code> | <code>FFDEMO-V1-0174</code> | Kheer Mix 250 g | Seasonal & Misc — Ramadan & Eid Essentials | <code>products/6b2d773300e85037dddfdac0/main.webp</code> |
| <code>6b2d773300e85037dddfdac1</code> | <code>FFDEMO-V1-0175</code> | Balloons 10 pcs | Seasonal & Misc — Gift Wrap & Party Supplies | <code>products/6b2d773300e85037dddfdac1/main.webp</code> |
| <code>6b2d773300e85037dddfdac2</code> | <code>FFDEMO-V1-0176</code> | Birthday Candles 12 pcs | Seasonal & Misc — Gift Wrap & Party Supplies | <code>products/6b2d773300e85037dddfdac2/main.webp</code> |
| <code>6b2d773300e85037dddfdac3</code> | <code>FFDEMO-V1-0177</code> | Gift Wrap Sheet | Seasonal & Misc — Gift Wrap & Party Supplies | <code>products/6b2d773300e85037dddfdac3/main.webp</code> |
| <code>6b2d773300e85037dddfdac4</code> | <code>FFDEMO-V1-0178</code> | Folding Umbrella | Seasonal & Misc — Travel & Daily Misc | <code>products/6b2d773300e85037dddfdac4/main.webp</code> |
| <code>6b2d773400e85037dddfdac5</code> | <code>FFDEMO-V1-0179</code> | Reusable Shopping Bag | Seasonal & Misc — Travel & Daily Misc | <code>products/6b2d773400e85037dddfdac5/main.webp</code> |
| <code>6b2d773400e85037dddfdac6</code> | <code>FFDEMO-V1-0180</code> | Pocket Tissue 10 Packs | Seasonal & Misc — Travel & Daily Misc | <code>products/6b2d773400e85037dddfdac6/main.webp</code> |

## 8. Image sourcing estimate

- **Required product assets:** 180 unique primary photos (one per product; no duplicates across SKUs). This is the estimated number to source for the stated product requirement.
- **Optional category assets:** 60 unique category tiles to replace every category placeholder currently returned by the API (15 main families + 45 flat subcategories). This brings the full catalogue-and-category visual refresh to 240 unique assets. If category imagery is intentionally out of scope, product-only sourcing remains 180.
- Additional gallery angles are not required for this pass; the schema supports up to eight URLs, but one accurate primary image per product is the minimum agreed mapping target.

## 9. Safe implementation and production rollout (after separate approval)

1. **Approve provider, asset policy, and this map.** Confirm the public CDN hostname, source/licensing rules, whether the 60 category tiles are included, and whether future category hierarchy changes are out of scope.
2. **Freeze a read-only baseline.** Export/compare current product IDs, SKUs, names, <code>categoryId</code>, <code>storeId</code>, <code>pricePoisha</code>, compare-at price, stock/reserved quantities, status, and existing <code>images</code>; store a protected rollback manifest. Never use product names alone as the update key.
3. **Acquire and review assets outside production.** Source/commission the 180 images, record rights and checksums, visually review each against its SKU/category, inspect dimensions and MIME type, and detect accidental duplicate files. Stage them in a non-production bucket/CDN and verify delivery before any database update.
4. **Implement image UX in a separately approved code change.** Add image-specific loading/error handling to product cards, gallery, and category tiles; use a local fallback; enable responsive image delivery (owned CDN or configured Next Image). Keep existing API data mapping unless verification reveals a new mismatch. Do not modify code as part of this audit.
5. **Use a new narrowly scoped backfill, not the catalogue seeder.** The current catalogue seed script is not an image migration tool and must not be rerun for this task. After explicit approval, prepare a dry-run-first, exact-target-gated operator operation that updates only <code>products.images</code>, matched by current ID + SKU and guarded by the expected existing <code>images</code> value. No writes in this phase.
6. **Canary and batch.** Apply a small approved canary batch, inspect live Shop, category, detail, Fresh Picks, and Sale views at mobile/tablet/desktop sizes, verify image headers/load and correct item-to-SKU mapping, then proceed in reviewed batches only if checks pass.
7. **Verify invariants and rollback readiness.** Re-read all 180 records and compare immutable fields against the baseline; check one unique intended image per SKU, CDN reachability, image decode, and the public list/detail API. Keep previous image arrays and use compare-and-set rollback so intervening edits are not overwritten.
8. **Preserve historical data.** Cart/wishlist images resolve from the current product and will reflect the new first image. Existing order item images are immutable purchase snapshots and should not be bulk-rewritten. If historical order pages need current images, handle that as a separate display-only, approved decision.
9. **Close the monitoring loop.** Track image 404/5xx and browser decode failures, retain rights metadata, and periodically verify the asset manifest against active product records. Do not expose storage credentials to the client or log them.

## 10. Audit boundary and open approvals

This audit did not download or create images, modify code, update MongoDB, run seeds/migrations, change Vercel settings, or add storage configuration. The report is a plan only. Approval is required before sourcing/uploading product images, changing frontend image behavior, selecting/provisioning a CDN, or modifying any production product image URL.

**Awaiting approval before implementation.**
