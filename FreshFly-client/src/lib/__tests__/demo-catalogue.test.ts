import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEMO_PRODUCTS,
  canPlaceOrderFromCatalogue,
  isDemoProductId,
  getDemoProducts,
  resolveDemoCatalogueEnabled,
} from "../demo-catalogue";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("demo catalogue data", () => {
  it("uses the demo catalogue by default in development and production", () => {
    expect(resolveDemoCatalogueEnabled("development", undefined)).toBe(true);
    expect(resolveDemoCatalogueEnabled("development", "false")).toBe(false);
    expect(resolveDemoCatalogueEnabled("production", undefined)).toBe(true);
    expect(resolveDemoCatalogueEnabled("production", "false")).toBe(false);
    expect(resolveDemoCatalogueEnabled("production", "true")).toBe(true);
  });

  it("contains 18 fully described products with unique local photos", () => {
    expect(DEMO_PRODUCTS).toHaveLength(18);
    expect(new Set(DEMO_PRODUCTS.map((product) => product.images[0])).size).toBe(18);

    for (const product of DEMO_PRODUCTS) {
      expect(product.sku).toMatch(/^FF-DEMO-\d{3}$/);
      expect(product.brand).toBeTruthy();
      expect(product.description.length).toBeGreaterThan(20);
      expect(product.pricePoisha).toBeGreaterThan(0);
      expect(product.stockQty).toBeGreaterThan(0);
      expect(product.unit).toBeTruthy();
      expect(typeof product.featured).toBe("boolean");
      expect(product.images[0]).toMatch(/^\/images\/products\/[\w-]+\.jpg$/);
      expect(product.images[0]).not.toMatch(/^https?:/);
    }
  });

  it("allows checkout only through server-validated demo items", () => {
    expect(canPlaceOrderFromCatalogue(true)).toBe(true);
    expect(canPlaceOrderFromCatalogue(false)).toBe(true);
    expect(DEMO_PRODUCTS.every((product) => product.id.startsWith("demo-product-"))).toBe(true);
    expect(isDemoProductId("demo-product-fresh-tomatoes-1-kg")).toBe(true);
    expect(isDemoProductId("64b0000000000000000000aa")).toBe(false);
  });

  it("filters by category, product search, and active discounts", () => {
    const fruit = getDemoProducts({ category: "fruits" });
    expect(fruit.items.length).toBeGreaterThan(0);
    expect(fruit.items.every((product) => product.categoryId === "demo-category-fruits")).toBe(true);

    const brandSearch = getDemoProducts({ q: "Sundarban" });
    expect(brandSearch.items.map((product) => product.name)).toEqual(["Raw Forest Honey"]);

    const storeFilter = getDemoProducts({ stores: "freshfly-dhanmondi-market" });
    expect(storeFilter.items).toHaveLength(18);

    const sale = getDemoProducts({ sale: "1", sort: "discount" });
    expect(sale.items.length).toBeGreaterThan(0);
    expect(sale.items.every((product) => product.compareAtPoisha != null)).toBe(true);
    expect(sale.items[0].discountPercent).toBeGreaterThanOrEqual(sale.items.at(-1)!.discountPercent);
  });

  it("serves catalogue requests without API calls when demo mode is enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_CATALOGUE", "true");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();

    const catalogue = await import("../catalogue");
    const [categories, products, detail, stores] = await Promise.all([
      catalogue.fetchCategories(),
      catalogue.fetchProducts({ page: 1, limit: 100 }),
      catalogue.fetchProductDetail("fresh-tomatoes-1-kg"),
      catalogue.fetchStores(),
    ]);

    expect(categories).toHaveLength(7);
    expect(products.items).toHaveLength(18);
    expect(detail.sku).toBe("FF-DEMO-001");
    expect(stores.items).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
