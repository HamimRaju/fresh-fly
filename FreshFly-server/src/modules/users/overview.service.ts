import { getCartDto } from "../cart/cart.service.js";
import { countOwnOrders } from "../orders/orders.service.js";
import { getWishlist } from "../wishlist/wishlist.service.js";
import { countAddresses } from "./addresses.service.js";

/**
 * Customer account overview (roadmap Phase 5 "dashboard aggregates"). Composes
 * the owning services' read APIs — it does not query other modules' models —
 * and only exposes counts/totals, never another customer's data.
 */
export interface AccountOverview {
  addresses: { count: number; defaultAddressId: string | null };
  cart: {
    lineCount: number;
    itemCount: number;
    subtotalPoisha: number;
    totalPoisha: number;
    unavailableLineCount: number;
  };
  wishlist: { count: number; unavailableCount: number };
  orders: { total: number; active: number };
}

export async function getAccountOverview(userId: string): Promise<AccountOverview> {
  const [addresses, cart, wishlist, orders] = await Promise.all([
    countAddresses(userId),
    getCartDto(userId),
    getWishlist(userId),
    countOwnOrders(userId),
  ]);
  return {
    addresses,
    cart: {
      lineCount: cart.lines.length,
      itemCount: cart.itemCount,
      subtotalPoisha: cart.subtotalPoisha,
      totalPoisha: cart.totalPoisha,
      unavailableLineCount: cart.lines.filter((l) => !l.purchasable).length,
    },
    wishlist: {
      count: wishlist.length,
      unavailableCount: wishlist.filter((i) => i.unavailable).length,
    },
    orders,
  };
}
