# FreshFly Product Image Implementation Plan

**Phase:** Planning and asset preparation only  
**Prepared:** 2026-12-25  
**Status:** Awaiting explicit approval before sourcing, uploads, code changes, or data writes

> This plan is not an implementation authorization. No production database records, hosted assets, deployment settings, or application code were changed. No seeds, migrations, or uploads were run. No secret environment values were read.

## 1. Executive summary

The read-only audit report records 180 products and 60 category records. Every current product and category image value is a labeled `placehold.co` PNG, not a real product/category photograph. The product API image mapping is correct.

The repository does **not** contain a configured Cloudinary integration: no Cloudinary SDK, configuration, upload service/route, or Cloudinary-specific environment fields were found. The server has generic optional `STORAGE_*` placeholders only. Existing architecture documentation recommends an S3-compatible storage integration, but no provider is selected or configured. Cloudinary should not be assumed or silently introduced; confirm the provider and account before implementation.

There are **0 verified, rights-cleared product photographs** and **0 verified, rights-cleared category photographs**. The project includes eight visually relevant, 600×600 local category JPEGs under `FreshFly-client/public/stitch/`; their source and licensing are undocumented, and several show packaging/text. They are unverified review candidates only, not approved assets. No exact product-photo files were found in the repository.

The product manifest maps every current product ID and SKU to a deterministic proposed WebP path. The category manifest contains 15 main-category labels and 45 subcategory labels observed in the audit's product mapping. Category IDs and canonical database slugs were not included in the audit; category slugs in the manifest are deterministic proposals derived from those labels and must be reconciled against a fresh read-only catalogue export before any upload or write.

## 2. Phase boundary and approvals

This phase creates mappings and a design only. It does not:

- Upload to Cloudinary or any other provider.
- Replace current image URLs or change MongoDB.
- Add an SDK, route, upload workflow, schema field, or frontend component.
- Change Vercel settings or environment variables.
- Run a seed, migration, or production command.

Before a later implementation phase, obtain explicit approval for:

1. The image provider and delivery hostname. Cloudinary is not configured in this repository; the existing architecture document's S3-compatible recommendation is also only a proposal.
2. The asset sourcing/commissioning and license policy, including treatment of product packaging, logos, and attribution.
3. Whether to source all 60 category images in addition to the required 180 product images.
4. The proposed filenames and category slugs after matching them to current category IDs/slugs.
5. Any server, client, deployment, or production-data work.

## 3. Architecture audit

| Area | Finding |
|---|---|
| Cloudinary | No SDK dependency, `CLOUDINARY_*`/`CLOUDINARY_URL` config, Cloudinary upload code, or Cloudinary delivery convention found in the inspected repository. No credential values were inspected. |
| Other storage | `FreshFly-server/src/config/env.ts` has optional generic `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, and `STORAGE_SECRET_KEY` fields. No provider adapter, upload route, or image CDN is implemented. `FreshFly-server/docs/EXTERNAL_INTEGRATIONS.md` recommends a future S3-compatible storage interface; provider selection remains open. |
| Product schema/types | `products.model.ts` stores `images: string[]` (default `[]`). `ProductDto.images` preserves the URL strings. There is no asset-key or license metadata field. |
| Category schema/types | `categories.model.ts` stores nullable `image: string`; `CategoryDto.image` is `string | null`. |
| Validation | Product create/update accepts up to eight URL strings (`.url()`, max 2048 characters); category create/update accepts a nullable URL. Validation does not verify host ownership, object existence, image content, relevance, or usage rights. |
| CRUD/API | Public catalogue GETs return product/category image references. Store Manager product POST/PATCH routes are authenticated and store-scoped; Admin category POST/PATCH routes are authenticated. These accept URLs, not files. There is no image upload API. |
| Manager UI | `FreshFly-client/src/components/manager/ProductForm.tsx` provides an “Image URLs” multiline field. `AdminProductsPage.tsx` provides an image URL field for category creation. There is no image file picker/upload flow. |
| Customer UI | Catalogue mapping uses `dto.images[0]` for cards and all `images[]` for product detail. Product cards have a generic SVG `onError` fallback; the product gallery has no image-error fallback. Category marquee uses the API image when truthy, so current placeholder URLs bypass local fallback art. |
| Loading/optimization | Product-card `<img>` uses lazy loading and async decoding. The gallery and category areas use native `<img>` elements; there is no dedicated per-image loading state. API-level skeletons exist separately. |
| Next.js configuration | `next.config.ts` has no remote image allowlist. Catalogue imagery currently uses native `<img>`, not `next/image`, so this does not block current URLs. If a later approved change uses `next/image`, restrict `remotePatterns` to the chosen FreshFly-owned delivery hostname. |
| Local assets | Eight `public/stitch/cat-*.jpg` category compositions are present and 600×600 JPEGs. No product photographs were found. Repository documentation does not establish their source/license. Do not treat them as cleared. |

### Relevant implementation surfaces

- Server: `src/modules/products/products.model.ts`, `products.validator.ts`, `products.routes.ts`, `products.service.ts`; `src/modules/categories/categories.model.ts`, `categories.validator.ts`, `categories.routes.ts`, `categories.service.ts`.
- Client: `src/lib/catalogue.ts`, `src/components/shop/ProductCard.tsx`, `src/components/product/ProductGallery.tsx`, `src/components/home/CategoryMarquee.tsx`, `src/components/manager/ProductForm.tsx`, `src/views/AdminProductsPage.tsx`.
- Image configuration: `FreshFly-client/next.config.ts`.
- Storage recommendation: `FreshFly-server/docs/EXTERNAL_INTEGRATIONS.md`.

## 4. Asset manifests and naming

### Products

- Scope: all 180 current products, one required primary asset per product.
- Required identifiers: `productId` and `sku`; product name and assigned category are descriptive/review fields, not write keys.
- Proposed key format: `products/{category-slug}/{sku}.webp`.
- Category slug: lowercase ASCII slug derived deterministically from the full category label shown in the audit (including the family prefix for subcategories). This avoids same-leaf-name collisions. The report did not include canonical category slugs; resolve each proposal against the live category record before use.
- Suggested image file: `{sku}.webp`.
- Target: 600×600, square 1:1, WebP, optimized for catalogue delivery.
- Current asset state: all 180 are `missing`; a manifest row or proposed key is not evidence that an image exists.

### Categories

- Scope: 60 proposed category images, based on the 15 family headings and 45 distinct subcategory labels in the audit mapping.
- Proposed key format: `categories/{category-slug}.webp`; for subcategories the slug includes the family and subcategory label.
- Suggested filename: `{category-slug}.webp`.
- Target: 600×600, square 1:1, WebP.
- Relationships in the manifest are inferred from the audit's `Family — Subcategory` display labels. The server schema is flat and the audit did not provide category IDs or canonical slugs; these relationships are planning metadata, not claims about a persisted parent-child relationship.
- Current asset state: all 60 are `missing` as cleared assets. Eight local category compositions are listed only as unverified candidates; they are not selected or license-cleared.

## 5. Asset sourcing and rights gate

No asset has been selected. Therefore, the source/license fields in both manifests are intentionally empty/not-selected, rather than filled with guessed URLs or licenses.

Priority order after approval:

1. FreshFly/vendor-owned original photography with a written commercial-use grant and exact SKU/category mapping.
2. Manufacturer/retailer product imagery only after written permission or applicable terms are verified for commercial ecommerce display, transformations, and delivery from FreshFly's provider. A public image URL alone is not permission.
3. Commissioned photography of the actual item when an exact source image is unavailable.
4. A stock/commons image only for a truthful generic commodity/category depiction, never to impersonate an exact branded SKU; verify the individual asset's license and any non-copyright rights.

Each acquired asset must have, at minimum: product ID/SKU or category identity; source page and original asset URL; creator/rightsholder; license/permission evidence and applicable terms; attribution requirements; acquisition/review date; checksum; original filename; final derivative dimensions/format; and reviewer/status. Keep that evidence with the manifest and preserve license obligations in the delivered site where required.

The Wikimedia Commons reuse guidance says license conditions vary per file and calls for checking attribution, license terms, modifications, and non-copyright restrictions on the individual file page. Pexels and Unsplash are potential discovery sources only; their official license pages could not be retrieved in this audit session, and no individual assets were selected from them. Provider-wide summaries do not replace item-level review.

## 6. Provider and upload design (future, approval-gated)

### Provider decision and organization

No provider should be treated as selected. First confirm whether FreshFly has an owner-approved Cloudinary account and project. The codebase audit found no existing Cloudinary integration. If Cloudinary is selected, use deterministic, entity-specific public IDs/folders, for example:

- `products/{category-slug}/{sku}` with SKU and product ID context metadata.
- `categories/{category-slug}` with category name and proposed/current category ID context.

Use the provider's folder/public-ID conventions only after verifying the account's folder mode and delivery-host options. If the owner selects the already-documented S3-compatible direction instead, use corresponding immutable object keys behind an approved FreshFly-owned CDN. Do not configure both providers without an explicit architecture decision.

### Upload workflow

1. Prepare and review local source files; reject any asset lacking rights evidence, correct subject, decodable image data, allowed MIME type, dimensions, and unique checksum.
2. Generate an upload batch from the approved manifest only. Refuse rows with `missing`, `unverified_candidate`, or incomplete source/license status.
3. Use server-side authenticated upload or a narrowly scoped server-signed upload flow; keep provider secrets out of the browser and logs. Apply size/type limits, inspect file signatures (not just extensions), and create deterministic asset identifiers.
4. Upload to a non-production/staging namespace first. Record provider asset ID/key, secure delivery URL, version, dimensions, format, bytes, checksum, and response status back into the reviewed asset record.
5. Verify the transformed/delivered asset visually and via HTTP/MIME/decode checks before any database update.

Cloudinary's official upload documentation recommends authenticated server-side uploads for backend workflows, meaningful asset folders and deterministic public IDs, and high-quality originals with transformations for delivery. Its transformation documentation describes resizing, format selection, and CDN delivery. These are provider capabilities, not proof Cloudinary is configured or approved for FreshFly.

### MongoDB image-reference update strategy

- Re-export a read-only production baseline immediately before any separately approved write. The audit mapping is not a permanent guarantee that production has not changed.
- Match each product by current MongoDB product ID **and** SKU; additionally compare current category/store references and expected old `images` value. Never update by name alone.
- Dry-run first; report matched, mismatched, missing, duplicate, and already-updated rows. Abort on any identity or expected-value mismatch.
- Update only the existing `images` field for products and only the existing `image` field for categories. Keep product ID, SKU, name, category, store, price, inventory, status, and all other fields unchanged.
- Use a small approved canary followed by reviewed batches. Record preimage URLs and use compare-and-set conditions so rollback cannot overwrite a concurrent human edit.
- Do not rewrite historical order-item image snapshots. Cart/wishlist views that resolve the current product image may naturally show the new current image.
- Do not use the catalogue seeder as an image migration tool.

### Backward compatibility, rendering, and fallback

- Keep the API's existing product `images: string[]` and category `image: string | null` contract in the first delivery; provider URLs remain ordinary strings.
- Existing URLs continue rendering during staged rollout. Do not replace any URL until the replacement file passes source, rights, and image checks.
- Add frontend work only in a separate approval-gated implementation change. Keep native `<img>` initially unless a distinct `next/image` change is approved.
- Add a stable image box/loading treatment and a single local neutral fallback for card, gallery, and category images. Prevent fallback loops and handle load/decode failures.
- If switching to `next/image`, configure an exact provider hostname allowlist and intentional responsive `sizes`; do not add broad wildcards.

### Store Manager replacement workflow

The current Manager form accepts raw image URLs; there is no replacement workflow to reuse. If a file workflow is approved later:

- Use an authenticated server-mediated or server-signed upload, validate file bytes/type/size and product context, and scope any product record update to the manager's assigned store.
- Use product ID/SKU as the stable target; verify ownership on every server write, audit the replacement, preserve the prior image reference, and support rollback.
- Do not let a client-supplied URL, store ID, provider key, role, or product identity bypass server validation/ownership checks.
- Treat category image changes as Admin-only under the existing category API authorization.

## 7. Verification and rollback gates

Before a production write in a future approved phase:

- Confirm exactly 180 current product identities and reconcile all IDs/SKUs/category IDs/store IDs against the baseline.
- Confirm every intended asset has a distinct subject-appropriate image, complete rights record, correct checksum, no unintended duplicates, square dimensions, decodable WebP output, and successful CDN response.
- Confirm category assets map to current category IDs/slugs and the proposed 15+45 grouping is still accurate.
- Dry-run the exact update set; then canary and review customer views at mobile/tablet/desktop.
- Re-read affected documents and compare all non-image fields to baseline; verify list/detail/API output, card/gallery/category decode, and fallback behavior.
- Keep original image references and use guarded compare-and-set rollback. Stop on any count, identity, rights, decode, or invariant mismatch.

## 8. Deliverables and counts

| Asset class | Manifest rows | Verified actual/right-cleared photos | Missing/uncleared |
|---|---:|---:|---:|
| Products | 180 | 0 | 180 |
| Categories | 60 | 0 | 60 |

The JSON manifests contain every mapping row and explicitly state that the proposed key is not an uploaded asset. The source/licensing report records the local unverified candidates, source research boundaries, and all missing counts.

## 9. Exact next phase

**Next phase: Phase 2 — Owner-approved source acquisition and rights clearance.** First confirm provider (Cloudinary account status versus the documented S3-compatible option), whether the optional 60 category images are included, and the accepted rights policy. Then acquire or commission and review assets against the manifests, updating each row with verifiable source/license evidence. Do not begin provider integration, upload, frontend work, or MongoDB updates until that asset gate is complete and the owner explicitly approves the next implementation phase.
