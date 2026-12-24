import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILTERS, discountPct, filterProducts, formatPrice, PRODUCTS, type Product,
} from "../shop-data";

describe("formatPrice / discountPct", () => {
  it("formats BDT with en-IN grouping", () => {
    expect(formatPrice(880)).toBe("৳880");
    expect(formatPrice(2418200)).toBe("৳24,18,200");
  });
  it("discountPct is 0 without oldPrice", () => {
    expect(discountPct(PRODUCTS[0])).toBeGreaterThan(0);
    expect(discountPct(PRODUCTS[2])).toBe(0);
  });
});

describe("filterProducts", () => {
  it("default filters return the full in-range catalogue", () => {
    expect(filterProducts(PRODUCTS, DEFAULT_FILTERS)).toHaveLength(PRODUCTS.length);
  });
  it("filters by category, query, sale and price range", () => {
    const byCat = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, category: "Fruits" });
    expect(byCat.every((p: Product) => p.category === "Fruits")).toBe(true);
    const byQuery = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, query: "avocado" });
    expect(byQuery.map((p: Product) => p.id)).toEqual(["avocado"]);
    const onSale = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, onSaleOnly: true });
    expect(onSale.every((p: Product) => discountPct(p) > 0)).toBe(true);
    const cheap = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, maxPrice: 100 });
    expect(cheap.every((p: Product) => p.price <= 100)).toBe(true);
  });
  it("sorts by price ascending/descending", () => {
    const asc = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, sort: "price-asc" });
    expect(asc[0].price).toBeLessThanOrEqual(asc[asc.length - 1].price);
    const desc = filterProducts(PRODUCTS, { ...DEFAULT_FILTERS, sort: "price-desc" });
    expect(desc[0].price).toBeGreaterThanOrEqual(desc[desc.length - 1].price);
  });
});
