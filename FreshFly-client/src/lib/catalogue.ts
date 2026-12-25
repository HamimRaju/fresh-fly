/**
 * Catalogue & store API integration (Step 03A).
 *
 * Talks only to the real public backend routes via the centralized client:
 *   GET /api/v1/products            (shop query: q, category, sort, min, max, stores, sale, page, limit)
 *   GET /api/v1/products/:idOrSlug  (+ relatedIds)
 *   GET /api/v1/products/:id/reviews
 *   GET /api/v1/categories          (active only, bare array `data`)
 *   GET /api/v1/stores              (verified only, paginated)
 *   GET /api/v1/delivery/coverage?address=
 *
 * Money is integer poisha on the server and taka (number) in the existing UI
 * view-model (`Product` in shop-data.ts, shared with not-yet-integrated
 * features). The adapter below is the ONE place that conversion happens:
 * `pricePoisha / 100`, `compareAtPoisha` only becomes `oldPrice` when it is
 * actually higher, the product's public route id is its `slug`, the category
 * display name is resolved from the categories list by `categoryId`, and the
 * store display name/slug come from the DTO summary fields.
 */

import { api, ApiClientError } from "./api-client";
import { apiEndpoints } from "./api-endpoints";
import {
  DEMO_CATALOGUE_ENABLED,
  getDemoCategories,
  getDemoProduct,
  getDemoProducts,
  getDemoStores,
} from "./demo-catalogue";
import type { CategoryPill, Product } from "./shop-data";
import type { ProductDetail, Review } from "../components/product/data";

/** Placeholder shown when a product has no image (matches ProductCard's onError fallback). */
export const PRODUCT_IMAGE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23e5e7eb'/%3E%3C/svg%3E";

/** Mirrors server `ProductDto` (products.service.ts). Dates arrive as ISO strings. */
export interface ProductDto {
  id: string;
  slug: string;
  sku: string | null;
  brand?: string;
  name: string;
  unit: string;
  description: string;
  images: string[];
  pricePoisha: number;
  compareAtPoisha: number | null;
  currency: string;
  categoryId: string;
  storeId: string;
  storeName?: string;
  storeSlug?: string;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  featured?: boolean;
  discountPercent?: number;
  inStock: boolean;
  status: string;
  ratingAvg: number;
  reviewCount: number;
  badges: string[];
  nutrition?: Record<string, string | number>;
  createdAt: string;
  updatedAt: string;
}

/** Detail DTO = product DTO + same-category related ids (getPublicProduct). */
export interface ProductDetailDto extends ProductDto {
  relatedIds: string[];
}

/** Mirrors server `CategoryDto` (categories.service.ts). */
export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Mirrors server `StoreDto` (stores.service.ts). */
export interface StoreDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo: string | null;
  cover: string | null;
  address: { street: string; area: string; city: string; postalCode: string };
  hours: string;
  isOpen: boolean;
  geo: { lat: number; lng: number } | null;
  status: string;
  managerId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Mirrors server `ReviewDto` (reviews.service.ts) — no reviewer name/avatar exists server-side. */
export interface ReviewDto {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Mirrors the server coverage result (delivery.service.ts checkCoverage). */
export interface DeliveryCoverage {
  address: string;
  covered: boolean;
  matchedArea: string | null;
  configured: boolean;
}

/** Shop query — parameter names/values exactly as the server `shopQuerySchema`. Money in poisha. */
export interface ShopApiQuery {
  q?: string;
  category?: string;
  sort?: "recommended" | "price-asc" | "price-desc" | "newest" | "discount";
  min?: number;
  max?: number;
  stores?: string;
  sale?: "1" | "true";
  page?: number;
  limit?: number;
}

export const poishaToTaka = (poisha: number): number => poisha / 100;
export const takaToPoisha = (taka: number): number => Math.round(taka * 100);

/** categoryId -> display name, for adapter use. */
export function categoryNameById(categories: readonly CategoryDto[]): Map<string, string> {
  return new Map(categories.map((c) => [c.id, c.name]));
}

/** Adapt a server product DTO to the existing UI `Product` view-model. */
export function toProduct(
  dto: ProductDto,
  categoriesById: ReadonlyMap<string, string> = new Map(),
): Product {
  const price = poishaToTaka(dto.pricePoisha);
  const compareAt = dto.compareAtPoisha != null ? poishaToTaka(dto.compareAtPoisha) : undefined;
  const created = Date.parse(dto.createdAt);
  return {
    // Production IDs are server ObjectIds; demo IDs are deliberately
    // non-ObjectId so CartProvider never sends them to cart/wishlist APIs.
    // `slug` is kept for pretty product URLs (detail accepts both).
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    sku: dto.sku,
    brand: dto.brand,
    description: dto.description,
    stockCount: dto.availableQty,
    featured: dto.featured,
    category: categoriesById.get(dto.categoryId) ?? "",
    unit: dto.unit,
    store: dto.storeName ?? dto.storeSlug ?? "",
    storeSlug: dto.storeSlug,
    price,
    oldPrice: compareAt != null && compareAt > price ? compareAt : undefined,
    addedAt: Number.isFinite(created) ? created : 0,
    inStock: dto.inStock,
    image: dto.images?.[0] ?? PRODUCT_IMAGE_FALLBACK,
  };
}

/** "All" pill + one pill per active category; `name` is the slug used as the shop filter value. */
export function toCategoryPills(categories: readonly CategoryDto[]): CategoryPill[] {
  return [
    { name: "All", label: "All Products", image: null },
    ...categories.map((c) => ({ name: c.slug, label: c.name, image: c.image })),
  ];
}

/** Build the detail view-model the existing product components consume. */
export function buildProductDetail(dto: ProductDetailDto, categoryName: string): ProductDetail {
  const product = toProduct(dto, new Map([[dto.categoryId, categoryName]]));
  const images = dto.images?.length ? dto.images : [PRODUCT_IMAGE_FALLBACK];
  return {
    eyebrow: categoryName || "FreshFly",
    gallery: images.map((src, i) => ({ src, alt: dto.name, caption: `Photo ${i + 1}` })),
    units: [{ label: dto.unit, price: product.price, orig: product.oldPrice }],
    description: dto.description?.trim()
      ? dto.description
      : "No description has been provided for this product yet.",
    rating:
      dto.reviewCount > 0
        ? { value: dto.ratingAvg.toFixed(1), count: dto.reviewCount }
        : undefined,
    sku: dto.sku,
    badges: dto.badges ?? [],
    nutrition: dto.nutrition
      ? Object.entries(dto.nutrition).map(([label, value]) => ({ label, value: String(value) }))
      : undefined,
  };
}

/** Map a server review DTO to the detail tab's review shape (no invented reviewer identity). */
export function toReview(dto: ReviewDto): Review {
  const date = new Date(dto.createdAt);
  return {
    id: dto.id,
    rating: dto.rating,
    text: dto.comment ?? "",
    date: Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    verifiedPurchase: dto.verifiedPurchase,
  };
}

/* ------------------------------- fetchers ------------------------------- */

export function fetchCategories(signal?: AbortSignal): Promise<CategoryDto[]> {
  if (DEMO_CATALOGUE_ENABLED) return Promise.resolve(getDemoCategories() as CategoryDto[]);
  return api.get<CategoryDto[]>(apiEndpoints.categories.list, { signal });
}

export function fetchStores(
  query: { q?: string; area?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  if (DEMO_CATALOGUE_ENABLED) return Promise.resolve(getDemoStores(query) as ReturnType<typeof getDemoStores>);
  return api.list<StoreDto>(apiEndpoints.stores.list, { query, signal });
}

export function fetchProducts(query: ShopApiQuery = {}, signal?: AbortSignal) {
  if (DEMO_CATALOGUE_ENABLED) {
    if (signal?.aborted) {
      return Promise.reject(new ApiClientError("ABORTED", "Request was aborted", 0));
    }
    return Promise.resolve(getDemoProducts(query));
  }
  return api.list<ProductDto>(apiEndpoints.products.list, {
    query: {
      q: query.q, category: query.category, sort: query.sort,
      min: query.min, max: query.max, stores: query.stores,
      sale: query.sale, page: query.page, limit: query.limit,
    },
    signal,
  });
}

export function fetchProductDetail(idOrSlug: string, signal?: AbortSignal): Promise<ProductDetailDto> {
  if (DEMO_CATALOGUE_ENABLED) {
    if (signal?.aborted) return Promise.reject(new ApiClientError("ABORTED", "Request was aborted", 0));
    const product = getDemoProduct(idOrSlug);
    if (!product) return Promise.reject(new ApiClientError("NOT_FOUND", "Product not found", 404));
    return Promise.resolve(product as ProductDetailDto);
  }
  return api.get<ProductDetailDto>(apiEndpoints.products.detail(idOrSlug), { signal });
}

export function fetchProductReviews(
  idOrSlug: string,
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  if (DEMO_CATALOGUE_ENABLED) {
    if (signal?.aborted) {
      return Promise.reject(new ApiClientError("ABORTED", "Request was aborted", 0));
    }
    return Promise.resolve({
      items: [],
      meta: { page: query.page ?? 1, limit: query.limit ?? 20, total: 0, totalPages: 1 },
    });
  }
  return api.list<ReviewDto>(apiEndpoints.products.reviews(idOrSlug), { query, signal });
}

export function postProductReview(
  idOrSlug: string,
  body: { rating: number; comment?: string },
  signal?: AbortSignal,
): Promise<ReviewDto> {
  if (DEMO_CATALOGUE_ENABLED) {
    return Promise.reject(new ApiClientError("FORBIDDEN", "Reviews are unavailable in demo mode.", 403));
  }
  return api.post<ReviewDto>(apiEndpoints.products.reviews(idOrSlug), body, { signal });
}

export function checkDeliveryCoverage(address: string, signal?: AbortSignal): Promise<DeliveryCoverage> {
  if (DEMO_CATALOGUE_ENABLED) {
    if (signal?.aborted) return Promise.reject(new ApiClientError("ABORTED", "Request was aborted", 0));
    return Promise.resolve({ address, covered: false, matchedArea: null, configured: false });
  }
  return api.get<DeliveryCoverage>(apiEndpoints.delivery.coverage, { query: { address }, signal });
}
