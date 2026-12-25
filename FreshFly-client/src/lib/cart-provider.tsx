"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CartContext, type CartContextValue } from "./cart-context";
import { useSession } from "./auth-client";
import { ApiClientError } from "./api-client";
import { DEMO_CATALOGUE_ENABLED } from "./demo-catalogue";
import {
  addCartItem, addWishlistItem, applyCartCoupon, clearServerCart, fetchCart, fetchWishlist,
  isProductObjectId, itemsRecordFromCart, mergeGuestCart, removeCartCoupon, removeCartItem,
  removeWishlistItem, updateCartItemQuantity, wishlistRecordFromItems,
  type CartDto, type WishlistItemDto,
} from "./cart-api";

/**
 * Cart & wishlist store (Step 03B) — server-backed for signed-in customers.
 *
 * - Signed-in customers: cart/wishlist come from GET /api/v1/cart and
 *   GET /api/v1/wishlist; every mutation calls the API and adopts the returned
 *   DTO as the new state (server totals/prices are authoritative — nothing
 *   monetary is computed or persisted client-side, and NOTHING is written to
 *   localStorage any more; legacy `freshfly-cart`/`freshfly-wishlist` keys
 *   are deleted on mount, never read).
 * - Demo catalogue mode: cart/wishlist stay in memory for every role; the
 *   account cart is neither read nor changed.
 * - Guests: cart additions are held in memory only for the session and merged
 *   into the server cart on sign-in via POST /cart/merge (the backend's
 *   designed guest-cart flow, stock-capped with conflicts reported).
 *   Guest wishlist toggles redirect to /login — the backend has no guest
 *   wishlist merge, so pretending otherwise would silently lose items.
 * - Non-ObjectId product ids (still issued by not-yet-integrated mock
 *   features such as assistant/orders "buy again") never reach the API —
 *   the server would reject them — and stay in the in-memory guest record.
 * - Signed-in non-customers (admin/store-manager): cart/wishlist routes are
 *   customer-only server-side, so no API calls are made (avoids 403s);
 *   in-memory behaviour is retained for those roles.
 *
 * Mutations resolve `false` (never throw) on failure and set `actionError`,
 * so existing fire-and-forget callers keep working.
 */

const LEGACY_CART_KEY = "freshfly-cart";
const LEGACY_WISHLIST_KEY = "freshfly-wishlist";

function sessionRole(user: unknown): string | undefined {
  if (!user || typeof user !== "object") return undefined;
  const role = (user as Record<string, unknown>).role;
  return typeof role === "string" ? role : undefined;
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  return fallback;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();
  const sessionUser = session?.user;
  const userId = sessionUser?.id;
  const role = sessionRole(sessionUser);
  const isCustomer = Boolean(userId && (role === undefined || role === "customer"));
  const signedIn = Boolean(userId);

  const [guestItems, setGuestItems] = useState<Record<string, number>>({});
  const guestItemsRef = useRef(guestItems);
  useEffect(() => { guestItemsRef.current = guestItems; }, [guestItems]);
  const [guestWishlist, setGuestWishlist] = useState<Record<string, boolean>>({});
  const [serverCart, setServerCart] = useState<CartDto | null>(null);
  const [wishlistItems, setWishlistItems] = useState<WishlistItemDto[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [popKey, setPopKey] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);

  /* Drop legacy localStorage cart/wishlist entirely (never read or migrated:
     pre-integration contents were mock-slug-keyed demo data). */
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_CART_KEY);
      localStorage.removeItem(LEGACY_WISHLIST_KEY);
    } catch {
      /* storage unavailable — nothing to clean */
    }
  }, []);

  /* Load (and guest-merge) server cart + wishlist for a customer session. */
  useEffect(() => {
    if (DEMO_CATALOGUE_ENABLED || !isCustomer || !userId) {
      // Reset server state when signed out / role changes.
      // oxlint-disable-next-line react/set-state-in-effect -- clearing server state on sign-out is an external (session) sync
      setServerCart(null);
      setWishlistItems([]);
      setLoadedUserId(null);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      setCartLoading(true);
      setWishlistLoading(true);
      setCartError(null);
      setWishlistError(null);
      try {
        const guestRealItems = Object.entries(guestItemsRef.current)
          .filter(([id, qty]) => isProductObjectId(id) && qty > 0)
          .map(([productId, quantity]) => ({ productId, quantity }));

        let cart: CartDto;
        if (guestRealItems.length > 0) {
          const merged = await mergeGuestCart(guestRealItems, controller.signal);
          cart = merged.cart;
          if (!cancelled) {
            // Merged ids leave the guest record; mock-id entries stay in-memory.
            setGuestItems((prev) => {
              const next = { ...prev };
              for (const { productId } of guestRealItems) delete next[productId];
              return next;
            });
            if (merged.conflicts.length > 0) {
              setActionError("Some items from your guest cart couldn’t be added in full (stock changed).");
            }
          }
        } else {
          cart = await fetchCart(controller.signal);
        }
        if (cancelled) return;
        setServerCart(cart);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setCartError(errorMessage(err, "Couldn’t load your cart. Please retry."));
      } finally {
        if (!cancelled) setCartLoading(false);
      }

      try {
        const items = await fetchWishlist(controller.signal);
        if (cancelled) return;
        setWishlistItems(items);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setWishlistError(errorMessage(err, "Couldn’t load your wishlist. Please retry."));
      } finally {
        if (!cancelled) {
          setWishlistLoading(false);
          setLoadedUserId(userId);
        }
      }
    })();
    return () => { cancelled = true; controller.abort(); };
    // guestItemsRef is read deliberately at session-start, not tracked as deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCustomer, userId, retryNonce]);

  const shouldUseServer = useCallback(
    (productId: string) => !DEMO_CATALOGUE_ENABLED && isCustomer && isProductObjectId(productId),
    [isCustomer],
  );

  const addItem = useCallback(
    async (productId: string, quantity = 1): Promise<boolean> => {
      const qty = Math.max(1, Math.floor(quantity) || 1);
      if (shouldUseServer(productId)) {
        try {
          setServerCart(await addCartItem(productId, qty));
          setActionError(null);
          setPopKey((k) => k + 1);
          return true;
        } catch (err) {
          setActionError(errorMessage(err, "Couldn’t add that item to your cart."));
          return false;
        }
      }
      setGuestItems((prev) => ({ ...prev, [productId]: (prev[productId] ?? 0) + qty }));
      setPopKey((k) => k + 1);
      return true;
    },
    [shouldUseServer],
  );

  const setQuantity = useCallback(
    async (productId: string, quantity: number): Promise<boolean> => {
      if (shouldUseServer(productId)) {
        try {
          setServerCart(await updateCartItemQuantity(productId, Math.max(0, Math.floor(quantity))));
          setActionError(null);
          return true;
        } catch (err) {
          setActionError(errorMessage(err, "Couldn’t update the quantity."));
          return false;
        }
      }
      setGuestItems((prev) => {
        if (quantity <= 0) {
          const next = { ...prev };
          delete next[productId];
          return next;
        }
        return { ...prev, [productId]: Math.floor(quantity) };
      });
      return true;
    },
    [shouldUseServer],
  );

  const removeItem = useCallback(
    async (productId: string): Promise<boolean> => {
      if (shouldUseServer(productId)) {
        try {
          setServerCart(await removeCartItem(productId));
          setActionError(null);
          return true;
        } catch (err) {
          setActionError(errorMessage(err, "Couldn’t remove that item."));
          return false;
        }
      }
      setGuestItems((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      return true;
    },
    [shouldUseServer],
  );

  const clearCart = useCallback(async (): Promise<boolean> => {
    if (isCustomer && !DEMO_CATALOGUE_ENABLED) {
      try {
        setServerCart(await clearServerCart());
        setActionError(null);
      } catch (err) {
        setActionError(errorMessage(err, "Couldn’t clear your cart."));
        return false;
      }
    }
    setGuestItems({});
    return true;
  }, [isCustomer]);

  const applyCoupon = useCallback(
    async (code: string): Promise<boolean> => {
      if (DEMO_CATALOGUE_ENABLED) {
        setActionError("Coupons are unavailable in demo mode.");
        return false;
      }
      if (!isCustomer) {
        setActionError("Sign in to apply a coupon.");
        return false;
      }
      try {
        setServerCart(await applyCartCoupon(code.trim()));
        setActionError(null);
        return true;
      } catch (err) {
        setActionError(errorMessage(err, "That coupon couldn’t be applied."));
        return false;
      }
    },
    [isCustomer],
  );

  const removeCoupon = useCallback(async (): Promise<boolean> => {
    if (!isCustomer || DEMO_CATALOGUE_ENABLED) return false;
    try {
      setServerCart(await removeCartCoupon());
      setActionError(null);
      return true;
    } catch (err) {
      setActionError(errorMessage(err, "Couldn’t remove the coupon."));
      return false;
    }
  }, [isCustomer]);

  const toggleWishlist = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!signedIn && !sessionPending) {
        router.push("/login");
        return false;
      }
      if (shouldUseServer(productId)) {
        const wished = wishlistRecordFromItems(wishlistItems)[productId] === true;
        try {
          const items = wished
            ? await removeWishlistItem(productId)
            : await addWishlistItem(productId);
          setWishlistItems(items);
          setActionError(null);
          return true;
        } catch (err) {
          setActionError(errorMessage(err, "Couldn’t update your wishlist."));
          return false;
        }
      }
      // Guests mid-session-check, non-customers, and mock-id toggles: in-memory only.
      setGuestWishlist((prev) => ({ ...prev, [productId]: !prev[productId] }));
      return true;
    },
    [signedIn, sessionPending, shouldUseServer, wishlistItems, router],
  );

  const items = useMemo(
    () => ({ ...guestItems, ...itemsRecordFromCart(isCustomer && !DEMO_CATALOGUE_ENABLED ? serverCart : null) }),
    [guestItems, serverCart, isCustomer],
  );

  const wishlist = useMemo(
    () => ({ ...guestWishlist, ...wishlistRecordFromItems(isCustomer && !DEMO_CATALOGUE_ENABLED ? wishlistItems : []) }),
    [guestWishlist, wishlistItems, isCustomer],
  );

  const hydrated = !sessionPending && (DEMO_CATALOGUE_ENABLED || !isCustomer || loadedUserId === userId);

  const value = useMemo<CartContextValue>(
    () => ({
      count: Object.values(items).reduce((a, b) => a + b, 0),
      popKey,
      items,
      hydrated,
      cart: isCustomer && !DEMO_CATALOGUE_ENABLED ? serverCart : null,
      cartLoading,
      cartError,
      wishlistItems,
      wishlistLoading,
      wishlistError,
      isCustomer,
      actionError,
      clearActionError: () => setActionError(null),
      retryCart: () => setRetryNonce((n) => n + 1),
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      applyCoupon,
      removeCoupon,
      wishlist,
      toggleWishlist,
    }),
    [
      items, popKey, hydrated, serverCart, cartLoading, cartError, wishlistItems,
      wishlistLoading, wishlistError, isCustomer, actionError, addItem, setQuantity,
      removeItem, clearCart, applyCoupon, removeCoupon, wishlist, toggleWishlist,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
