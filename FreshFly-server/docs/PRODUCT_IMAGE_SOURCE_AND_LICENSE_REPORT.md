# Product Image Source and License Report

**Prepared:** 2026-12-25  
**Scope:** Repository-local asset review and source/licensing research for the 180 product and 60 category mapping rows  
**Status:** Planning only; no assets selected, downloaded, uploaded, or published

> No application code, production records, provider configuration, or deployment settings were changed. No secrets were read. The mappings do not imply that proposed files exist.

## 1. Verified / unverified / missing counts

| Classification | Products | Categories | Meaning |
|---|---:|---:|---|
| Verified actual, rights-cleared photographs | 0 | 0 | No asset has both subject/category review and documented commercial-use rights verified for FreshFly. |
| Unverified local candidates | 0 | 8 | Eight local category JPEGs look category-relevant, but provenance/license is absent; they are not selected. |
| Missing or not cleared for use | 180 | 60 | No eligible asset is currently mapped for production use. Local candidates do not reduce the cleared/missing count. |

The audit report documents 180 product and 60 category API image values as labeled Placehold PNG placeholders, not actual product/category photography. Those current URLs remain untouched.

## 2. Repository asset inventory

No exact product photographs were found in the inspected client/server public asset directories. The following eight local files are square 600×600 JPEG compositions and may be reviewed only as unverified category candidates:

| Local file | Visual subject from inspection | Status / issue |
|---|---|---|
| `FreshFly-client/public/stitch/cat-vegetables.jpg` | Broccoli, carrot, leafy vegetable | Unverified: asset provenance and license not recorded. |
| `FreshFly-client/public/stitch/cat-fruits.jpg` | Citrus, mango, berries | Unverified: asset provenance and license not recorded. |
| `FreshFly-client/public/stitch/cat-pantry.jpg` | Oil, honey jar, grain bowl | Unverified: provenance unknown; visible label text; not an exact product image. |
| `FreshFly-client/public/stitch/cat-dairy.jpg` | Eggs, cheese, milk bottle | Unverified: provenance unknown; visible package/label text; not an exact product image. |
| `FreshFly-client/public/stitch/cat-bakery.jpg` | Bread and croissants | Unverified: asset provenance and license not recorded. |
| `FreshFly-client/public/stitch/cat-meat.jpg` | Salmon fillet | Unverified: provenance not recorded; does not establish suitability for every frozen meat/seafood category. |
| `FreshFly-client/public/stitch/cat-beverages.jpg` | Two bottled drinks | Unverified: provenance unknown; visible label text; not an exact product image. |
| `FreshFly-client/public/stitch/cat-snacks.jpg` | Bowl of mixed-grain/fruit snack | Unverified: provenance not recorded; category fit is limited. |

All eight candidates are omitted from the verified counts and are listed in the category manifest only for human review. They must not be copied to a provider, assigned to production categories, or used as product images without establishing provenance, rights, and suitability. Existing repository documentation does not provide their source/licensing record.

## 3. Source research and license handling

### Priority sources

1. **Vendor/FreshFly-owned originals or commissioned photography** — preferred. Obtain written authorization covering commercial ecommerce display, CDN/provider storage, resizing/conversion, and any required attribution. Record the exact product ID/SKU and package/variant.
2. **Manufacturer/retailer image libraries** — only with a documented permission or terms grant that covers FreshFly's intended commercial use and image modifications. Search result visibility or a public image URL is not permission.
3. **Stock providers** — candidates only after reviewing the provider's current terms and the specific image's permitted use, model/property releases where relevant, attribution, and restrictions on standalone redistribution or product packaging.
4. **Wikimedia Commons** — possible for generic commodities/category imagery, not a default product-packaging source. The Commons reuse guidance says per-file terms vary and requires checking the file page for author, license, attribution, modification/share-alike and other non-copyright restrictions. Verify each file independently and preserve the attribution record.

### Source-policy references checked

| Source | Reference | Research result |
|---|---|---|
| Wikimedia Commons reuse guidance | [Commons:Reusing content outside Wikimedia](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) | Retrieved. The guidance says individual file pages specify license terms; attribution, license-link, share-alike/derivative terms, and other restrictions may apply. It also notes Commons does not warrant the correctness of licensing information, so each file must be independently checked. |
| Cloudinary upload documentation | [Upload images](https://cloudinary.com/documentation/upload_images) | Retrieved for infrastructure design only. It recommends authenticated server-side uploads for backend workflows, meaningful folders, deterministic public IDs, and high-quality originals. This does not show FreshFly has Cloudinary configured or grant rights to any image. |
| Cloudinary transformations | [Image transformations](https://cloudinary.com/documentation/image_transformations) | Retrieved for delivery design only. It documents resizing, output format/quality transformations, and CDN delivery. No assets were uploaded or transformed. |
| Pexels | [Pexels license](https://www.pexels.com/license/) | Official page could not be retrieved in this audit session. Treat as a discovery lead only; no Pexels assets were selected or cleared. |
| Unsplash | [Unsplash license](https://unsplash.com/license) | Official page could not be retrieved in this audit session. Treat as a discovery lead only; no Unsplash assets were selected or cleared. |

Web search was unavailable in the session, and the Pexels/Unsplash license pages could not be fetched. This report therefore makes no provider-wide legal conclusion for those services. Individual assets still require a fresh terms review before use.

## 4. Per-asset source and licensing records

The product and category JSON manifests each include a source/license record for every planned asset. Since there are no selected assets:

- `sourceUrl`, `creatorOrRightsholder`, `licenseName`, `licenseUrl`, and `attribution` are unset/null.
- Source status is `not_selected`; image status remains `missing`.
- No candidate URL has been invented, and no license is inferred from public accessibility.

Once an asset is selected, complete its source record with the original asset page/URL, creator/rightsholder, exact license or written-permission evidence, any required attribution, restrictions on editing/commercial use/redistribution, verification date, reviewer, and a checksum for the acquired original and delivered derivative.

## 5. Manual-review rules

Mark an asset `requires_manual_review` (not verified) when any of these apply:

- The photograph may not depict the exact product, size, flavor, variety, or packaging.
- Manufacturer marks, logos, text, label, or package identity are visible but not confirmed for the mapped SKU and authorized.
- Source URL, creator, license, attribution, permission scope, or modification rights are unclear.
- The source terms prohibit commercial use, require incompatible share-alike terms, restrict transformations, or do not clearly permit the intended use.
- The image is a generic category/commodity photo being considered for a specific SKU.
- The image is blurry, low-resolution, watermarked, promotional/text-heavy, duplicated, or unsuitable for the consistent square storefront style.

No exact product-photo source was found or selected for any of the 180 products; every product requires source acquisition/manual review. The eight local category candidates also require provenance/license review and visual approval.

## 6. Rights and publication gate

Do not upload or publish an asset until the record has complete source and license evidence, the visual subject is approved, and the owner has approved the provider and asset scope. Preserve the license evidence and attribution obligations with the asset record. If permission cannot be established, leave the asset missing and source/commission a different image.

**Current outcome: 0 verified product photographs, 180 missing product images, 0 verified category photographs, 60 missing category images, and 8 unverified local category candidates.**
