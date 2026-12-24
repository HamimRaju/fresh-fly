/**
 * Product-detail view types (Step 03A).
 *
 * The Phase-1 mock detail layer (hard-coded avocado story/reviews/bundle and
 * catalogue-derived helpers) was removed when the detail page was wired to
 * the real API: `src/lib/catalogue.ts` now builds these shapes from server
 * DTOs (`buildProductDetail`, `toReview`). Only the presentational types the
 * product components consume remain here.
 */

export interface GalleryImage {
  src: string;
  alt: string;
  caption: string;
}

export interface UnitOption {
  label: string;
  price: number;
  orig?: number;
}

/** One customer review from the server. Reviewer name/avatar are not provided by the API. */
export interface Review {
  id: string;
  /** 1–5 */
  rating: number;
  text: string;
  date: string;
  verifiedPurchase: boolean;
}

export interface NutritionRow {
  label: string;
  value: string;
}

export interface ProductDetail {
  /** Category band above the title. */
  eyebrow: string;
  /** Display title when it differs from the catalogue name. */
  longTitle?: string;
  /** Present only when the product has reviews (server ratingAvg/reviewCount). */
  rating?: { value: string; count: number };
  gallery: GalleryImage[];
  units: UnitOption[];
  description: string;
  reviews?: Review[];
  bundleCopy?: string;
  /** Server SKU, when set. */
  sku?: string | null;
  badges?: string[];
  /** Server nutrition facts, when present. */
  nutrition?: NutritionRow[];
}
