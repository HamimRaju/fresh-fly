import { createContext, useContext } from "react";
import type { CartDto, WishlistItemDto } from "./cart-api";

export interface CartContextValue {
  count: number;
  /** increments on every add — Navbar uses it as a badge pop-animation key */
  popKey: number;
  /** productId (ObjectId for server items) -> quantity; derived from the server cart when signed in */
  items: Record<string, number>;
  /** false while the session and initial server cart/wishlist load (avoids empty flash) */
  hydrated: boolean;
  /** Authoritative server cart for signed-in customers; null for guests / not-yet-loaded. */
  cart: CartDto | null;
  cartLoading: boolean;
  cartError: string | null;
  /** Server wishlist items in saved order (customers); empty for guests. */
  wishlistItems: WishlistItemDto[];
  wishlistLoading: boolean;
  wishlistError: string | null;
  /** True when a customer session is active and server cart/wishlist are in use. */
  isCustomer: boolean;
  /** Last mutation failure (e.g. out-of-stock conflict), cleared on the next success. */
  actionError: string | null;
  clearActionError: () => void;
  /** Re-fetch server cart + wishlist (load-error retry). */
  retryCart: () => void;
  /** Add `quantity` (default 1). Resolves false (never throws) on failure; see actionError. */
  addItem: (productId: string, quantity?: number) => Promise<boolean>;
  /** quantity <= 0 removes the line. Resolves false on failure. */
  setQuantity: (productId: string, quantity: number) => Promise<boolean>;
  removeItem: (productId: string) => Promise<boolean>;
  clearCart: () => Promise<boolean>;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => Promise<boolean>;
  wishlist: Record<string, boolean>;
  /** Toggle wishlist membership. Guests are sent to sign-in (no guest wishlist merge exists). */
  toggleWishlist: (productId: string) => Promise<boolean>;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within <CartProvider>");
  return ctx;
}
