/**
 * Cart & wishlist API types + pure adapters (Step 03B).
 *
 * Mirrors the server DTOs exactly:
 * - Cart (`cart.service.ts` CartDto extends `pricing.service.ts` PricingBreakdown):
 *   money is integer poisha; only purchasable lines count toward subtotal;
 *   `deliveryFeePoisha` is null when no delivery method/fees are configured
 *   (totals then exclude delivery — never invented client-side).
 * - Wishlist (`wishlist.service.ts`): items retain stock-out state with
 *   `unavailable`/`unavailableReason`; order is the saved order.
 * - Merge (`POST /cart/merge`) returns `{ cart, conflicts }`, NOT a bare cart.
 *
 * All endpoints are customer-only server-side (session cookie required) and
 * product identity is the 24-hex ObjectId — product slugs are rejected.
 */

import { api } from "./api-client";
import { apiEndpoints } from "./api-endpoints";

/** True only for Mongo ObjectId strings — the server's productId format. */
export function isProductObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

/** Mirrors server `PricedLine` (pricing.service.ts). */
export interface CartLineDto {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string | null;
  sku?: string | null;
  storeId: string;
  pricePoisha: number;
  quantity: number;
  availableQty: number;
  purchasable: boolean;
  unavailableReason?: string;
  lineSubtotalPoisha: number;
  inStock: boolean;
}

/** Mirrors server `CartDto` (cart.service.ts). */
export interface CartDto {
  currency: string;
  lines: CartLineDto[];
  itemCount: number;
  subtotalPoisha: number;
  discountPoisha: number;
  deliveryFeePoisha: number | null;
  totalPoisha: number;
  coupon: {
    code: string;
    applied: boolean;
    type?: "fixed" | "percent";
    discountPoisha: number;
    reason?: string;
  } | null;
}

/** Mirrors server merge result (cart.service.ts mergeGuestCart). */
export interface MergeCartResult {
  cart: CartDto;
  conflicts: Array<{
    productId: string;
    requestedQuantity: number;
    appliedQuantity: number;
    reason: string;
  }>;
}

/** Mirrors server `WishlistItemDto` (wishlist.service.ts). */
export interface WishlistItemDto {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string | null;
  sku?: string | null;
  pricePoisha: number;
  availableQty: number;
  inStock: boolean;
  unavailable: boolean;
  unavailableReason?: string;
}

/** productId -> quantity record derived from a server cart (context `items` shape). */
export function itemsRecordFromCart(cart: CartDto | null): Record<string, number> {
  if (!cart) return {};
  return Object.fromEntries(cart.lines.map((l) => [l.productId, l.quantity]));
}

/** productId -> true record derived from server wishlist items (context `wishlist` shape). */
export function wishlistRecordFromItems(items: readonly WishlistItemDto[]): Record<string, boolean> {
  return Object.fromEntries(items.map((i) => [i.productId, true]));
}

/* ------------------------------- fetchers ------------------------------- */

export function fetchCart(signal?: AbortSignal): Promise<CartDto> {
  return api.get<CartDto>(apiEndpoints.cart.root, { signal });
}

export function addCartItem(productId: string, quantity = 1, signal?: AbortSignal): Promise<CartDto> {
  return api.post<CartDto>(apiEndpoints.cart.items, { productId, quantity }, { signal });
}

export function updateCartItemQuantity(productId: string, quantity: number, signal?: AbortSignal): Promise<CartDto> {
  return api.patch<CartDto>(apiEndpoints.cart.item(productId), { quantity }, { signal });
}

export function removeCartItem(productId: string, signal?: AbortSignal): Promise<CartDto> {
  return api.delete<CartDto>(apiEndpoints.cart.item(productId), { signal });
}

export function clearServerCart(signal?: AbortSignal): Promise<CartDto> {
  return api.delete<CartDto>(apiEndpoints.cart.root, { signal });
}

export function applyCartCoupon(code: string, signal?: AbortSignal): Promise<CartDto> {
  return api.post<CartDto>(apiEndpoints.cart.coupon, { code }, { signal });
}

export function removeCartCoupon(signal?: AbortSignal): Promise<CartDto> {
  return api.delete<CartDto>(apiEndpoints.cart.coupon, { signal });
}

export function mergeGuestCart(
  items: Array<{ productId: string; quantity: number }>,
  signal?: AbortSignal,
): Promise<MergeCartResult> {
  return api.post<MergeCartResult>(apiEndpoints.cart.merge, { items }, { signal });
}

export function fetchWishlist(signal?: AbortSignal): Promise<WishlistItemDto[]> {
  return api.get<WishlistItemDto[]>(apiEndpoints.wishlist.root, { signal });
}

export function addWishlistItem(productId: string, signal?: AbortSignal): Promise<WishlistItemDto[]> {
  return api.post<WishlistItemDto[]>(apiEndpoints.wishlist.item(productId), undefined, { signal });
}

export function removeWishlistItem(productId: string, signal?: AbortSignal): Promise<WishlistItemDto[]> {
  return api.delete<WishlistItemDto[]>(apiEndpoints.wishlist.item(productId), { signal });
}
