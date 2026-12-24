import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addCartItem, addWishlistItem, applyCartCoupon, fetchCart, fetchWishlist,
  isProductObjectId, itemsRecordFromCart, mergeGuestCart, removeCartItem,
  updateCartItemQuantity, wishlistRecordFromItems,
  type CartDto,
} from "../cart-api";

const PID = "64b000000000000000000001";
const cart: CartDto = {
  currency: "BDT",
  lines: [{
    productId: PID, slug: "rice", name: "Rice", unit: "5 kg", image: null,
    storeId: "s1", pricePoisha: 42000, quantity: 2, availableQty: 10,
    purchasable: true, lineSubtotalPoisha: 84000, inStock: true,
  }],
  itemCount: 2, subtotalPoisha: 84000, discountPoisha: 0,
  deliveryFeePoisha: null, totalPoisha: 84000, coupon: null,
};

function stubFetchOk(body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify({ success: true, data: body }), {
    status: 200, headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("isProductObjectId", () => {
  it("accepts only 24-hex ObjectIds (server cart/wishlist product identity)", () => {
    expect(isProductObjectId(PID)).toBe(true);
    expect(isProductObjectId("miniket-rice-5-kg")).toBe(false);
    expect(isProductObjectId("avocado")).toBe(false);
    expect(isProductObjectId("")).toBe(false);
  });
});

describe("record adapters", () => {
  it("derives items/wishlist records from server DTOs", () => {
    expect(itemsRecordFromCart(cart)).toEqual({ [PID]: 2 });
    expect(itemsRecordFromCart(null)).toEqual({});
    expect(wishlistRecordFromItems([
      { productId: PID, slug: "rice", name: "Rice", unit: "5 kg", image: null, pricePoisha: 42000, availableQty: 1, inStock: true, unavailable: false },
    ])).toEqual({ [PID]: true });
  });
});

describe("cart endpoints (via centralized client)", () => {
  it("GET /api/v1/cart unwraps the CartDto", async () => {
    const fn = stubFetchOk(cart);
    await expect(fetchCart()).resolves.toMatchObject({ itemCount: 2, totalPoisha: 84000 });
    expect(String((fn.mock.calls[0] as unknown[])[0])).toContain("/api/v1/cart");
    expect((fn.mock.calls[0] as unknown as [string, RequestInit])[1].credentials).toBe("include");
  });
  it("POST /items and PATCH/DELETE item use validated payloads/paths", async () => {
    const fn = stubFetchOk(cart);
    await addCartItem(PID, 3);
    await updateCartItemQuantity(PID, 0);
    await removeCartItem(PID);
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain("/api/v1/cart/items");
    expect(calls[0][1].method).toBe("POST");
    expect(calls[0][1].body).toBe(JSON.stringify({ productId: PID, quantity: 3 }));
    expect(calls[1][0]).toContain(`/api/v1/cart/items/${PID}`);
    expect(calls[1][1].method).toBe("PATCH");
    expect(calls[1][1].body).toBe(JSON.stringify({ quantity: 0 }));
    expect(calls[2][1].method).toBe("DELETE");
  });
  it("POST /coupon sends only the code", async () => {
    const fn = stubFetchOk({ ...cart, coupon: { code: "SAVE10", applied: true, discountPoisha: 8400 } });
    await applyCartCoupon(" save10 ");
    const [, init] = (fn.mock.calls[0] as unknown as [string, RequestInit]);
    expect(init.method).toBe("POST");
    expect(String(init.body)).toContain('"code"');
  });
  it("POST /merge returns { cart, conflicts } shape", async () => {
    stubFetchOk({ cart, conflicts: [{ productId: PID, requestedQuantity: 5, appliedQuantity: 1, reason: "capped_at_stock" }] });
    const result = await mergeGuestCart([{ productId: PID, quantity: 5 }]);
    expect(result.cart.itemCount).toBe(2);
    expect(result.conflicts[0].reason).toBe("capped_at_stock");
  });
});

describe("wishlist endpoints", () => {
  it("GET/POST wishlist use productId paths", async () => {
    const fn = stubFetchOk([]);
    await fetchWishlist();
    await addWishlistItem(PID);
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain("/api/v1/wishlist");
    expect(calls[1][0]).toContain(`/api/v1/wishlist/${PID}`);
    expect(calls[1][1].method).toBe("POST");
  });
});
