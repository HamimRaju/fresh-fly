# Dummy Product Image Acquisition Report

**Date:** 2026-12-25  
**Source of truth:** `FreshFly-server/docs/PRODUCT_IMAGE_ASSET_MANIFEST.json`  
**Detailed records:** `FreshFly-server/docs/DUMMY_PRODUCT_IMAGE_LICENSE_REPORT.json`

## Result

| Measure | Result |
|---|---:|
| Total products | 180 |
| Downloaded and verified photographs | 1 |
| Missing photographs | 179 |
| Failed downloads | 0 |
| Verified commercial-use-compatible licenses | 1 |
| Exact duplicate image pairs | 0 |
| Local image storage | 18,002 bytes (about 17.58 KiB) |

All 180 manifest rows are present in the licensing report with their original IDs, SKUs, product names, categories, and proposed asset keys. No product identity or category relation was changed. No unrelated photograph was substituted.

## Acquired image

- **Product:** Ripe Tomato 1 kg (`FFDEMO-V1-0015`)
- **Local file:** `FreshFly-client/public/images/products/fresh-produce/FFDEMO-V1-0015.webp`
- **Source:** [WordPress Photo Directory — “A ripe tomato sits on the kitchen counter, glistening with moisture.”](https://wordpress.org/photos/photo/517688a585/)
- **Photographer:** Eduardo Salinas
- **License:** [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
- **Commercial-use evidence:** The source page states that submitted original photos are under CC0 and may be used anywhere, for any purpose, without permission, attribution, or payment. Attribution is appreciated but not required; authorship must not be claimed.
- **Downloaded original:** [2048×1536 JPEG](https://pd.w.org/2025/07/517688a585aecce14.94019007-2048x1536.jpg); HTTP 200.
- **Delivered image:** 600×600 WebP, 18,002 bytes. The original and derivative decoded successfully. The image was visually checked as a realistic ripe tomato photograph with no visible brand, watermark, or unrelated product.
- **Presentation note:** The source has a light kitchen-counter background rather than a seamless studio backdrop; it is retained as a truthful loose-produce image, not presented as branded retail packaging.
- **SHA-256:** `717d5ed47629caa15d5d11b2a0750cd95845dab3da41e6d0eaa57398ccf1531e`

## Missing and rejected candidates

The other 179 products remain **MISSING**: no exact, suitable photograph with independently checked commercial-use-compatible terms was selected for them. Search results that were illustrations, unrelated subjects, or insufficiently licensed were rejected. A Public Domain Mark result was not treated as a clear license grant. Wikimedia Commons search was unavailable due to a search-service error, and the Pexels/Unsplash license pages could not be retrieved in this session. No prohibited scraping, API restriction bypass, or copyrighted retail package-image reuse was used.

Only the tomato asset was downloaded, so duplicate checking found no duplicate pairs; its delivered SHA-256 is recorded above and in the JSON report. Reuse across unrelated products: **none**.

## Frontend integration and resolution

- The existing manifest-derived mapping still contains all 180 SKU/product-ID keys.
- Added an availability list containing only the verified tomato file. The resolver now selects a local static path only when its file has been acquired; unavailable dummy assets use the existing neutral fallback instead of requesting 404 paths or displaying dummy placeholder URLs.
- Resolution remains **valid Cloudinary image → available matching local image → legacy web URL for unmapped products → neutral fallback**. A valid Cloudinary asset is never replaced by a local dummy image.
- The acquired file is under the exact local public path mapped to `FFDEMO-V1-0015`. The remaining 179 mapped paths do not point to files yet and are intentionally not emitted by the resolver.
- No Cloudinary upload, production MongoDB change, Vercel change, or unrelated UI redesign was performed.

## Verification

The acquisition report records HTTP status, original/delivered image formats and dimensions, checksums, file size, source attribution, and license details for the downloaded image.

| Check | Result |
|---|---|
| Manifest rows accounted for | Pass — 180/180 |
| Existing frontend SKU mappings preserved | Pass — 180 |
| Acquired local paths exist and decode | Pass — 1/1; 600×600 WebP |
| Missing local paths requested by resolver | Pass — 0; 179 missing entries return the neutral fallback |
| Exact duplicate-file check | Pass — 0 duplicate pairs among 1 acquired file |
| Focused product-image tests | Pass — 6 tests across 2 files |
| Client typecheck | Pass |
| Client lint | Pass |
| Next.js production build | Pass — Next.js 16.5.3 |

