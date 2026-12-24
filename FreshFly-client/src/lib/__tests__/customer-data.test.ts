import { describe, expect, it } from "vitest";
import { computeTotals, isValidBdPhone, linesFromCart, type CartLine } from "../customer-data";
import type { Product } from "../shop-data";

const product = (over: Partial<Product>): Product => ({
  id: "x", name: "X", category: "Fruits", unit: "1 kg", store: "S",
  price: 100, addedAt: 1, inStock: true, image: "img", ...over,
});

const line = (price: number, quantity: number): CartLine => ({
  product: product({ price }), quantity,
});

describe("computeTotals", () => {
  it("sums subtotal, standard delivery and item count", () => {
    const t = computeTotals([line(100, 2), line(50, 1)]);
    expect(t).toMatchObject({ subtotal: 250, deliveryFee: 40, couponDiscount: 0, total: 290, itemCount: 3 });
  });
  it("uses express fee and FRESH10 coupon (case-insensitive)", () => {
    const t = computeTotals([line(200, 1)], { deliveryMethod: "express", couponCode: "fresh10" });
    expect(t).toMatchObject({ deliveryFee: 90, couponDiscount: 20, total: 270 });
  });
  it("empty cart has no delivery fee", () => {
    expect(computeTotals([]).total).toBe(0);
    expect(computeTotals([]).deliveryFee).toBe(0);
  });
  it("unknown coupon gives no discount", () => {
    expect(computeTotals([line(100, 1)], { couponCode: "NOPE" }).couponDiscount).toBe(0);
  });
});

describe("linesFromCart", () => {
  it("drops unknown ids and non-positive quantities", () => {
    const lines = linesFromCart({ avocado: 2, "does-not-exist": 5, milk: 0 });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ quantity: 2 });
    expect(lines[0].product.id).toBe("avocado");
  });
});

describe("isValidBdPhone", () => {
  it("accepts local and +880 formats, ignores spaces/dashes", () => {
    expect(isValidBdPhone("01712345678")).toBe(true);
    expect(isValidBdPhone("+880 1712-345678")).toBe(true);
  });
  it("rejects short/invalid numbers", () => {
    expect(isValidBdPhone("017123")).toBe(false);
    expect(isValidBdPhone("02712345678")).toBe(false);
  });
});
