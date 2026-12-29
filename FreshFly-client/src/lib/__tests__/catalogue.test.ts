import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildProductDetail, poishaToTaka, takaToPoisha, toCategoryPills,
  toProduct, toReview, type ProductDto,
} from "../catalogue";

const dto: ProductDto = {
  id: "64b000000000000000000001",
  slug: "miniket-rice-5-kg",
  sku: "RICE-5KG",
  name: "Miniket Rice 5 kg",
  unit: "5 kg bag",
  description: "Polished everyday miniket rice.",
  images: ["https://example.com/rice.jpg", "https://example.com/rice-2.jpg"],
  pricePoisha: 42000,
  compareAtPoisha: 50000,
  currency: "BDT",
  categoryId: "cat-rice",
  storeId: "store-1",
  storeName: "Dhanmondi Daily Grocers",
  storeSlug: "dhanmondi-daily-grocers",
  stockQty: 35,
  reservedQty: 0,
  availableQty: 35,
  inStock: true,
  status: "active",
  ratingAvg: 4.5,
  reviewCount: 2,
  badges: ["Popular"],
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("money conversion", () => {
  it("converts poisha<->taka", () => {
    expect(poishaToTaka(42000)).toBe(420);
    expect(takaToPoisha(420)).toBe(42000);
  });
});

describe("toProduct", () => {
  it("adapts DTO: slug id, poisha prices, category/store names, first image", () => {
    const p = toProduct(dto, new Map([["cat-rice", "Rice & Grains"]]));
    expect(p).toMatchObject({
      id: "64b000000000000000000001",
      slug: "miniket-rice-5-kg",
      name: "Miniket Rice 5 kg",
      category: "Rice & Grains",
      store: "Dhanmondi Daily Grocers",
      storeSlug: "dhanmondi-daily-grocers",
      price: 420,
      oldPrice: 500,
      inStock: true,
      image: "https://example.com/rice.jpg",
    });
    expect(p.addedAt).toBe(Date.parse(dto.createdAt));
  });
  it("drops compareAt when not higher and falls back to a placeholder image", () => {
    const p = toProduct({ ...dto, compareAtPoisha: 42000, images: [] });
    expect(p.oldPrice).toBeUndefined();
    expect(p.image.startsWith("data:image/svg+xml")).toBe(true);
    expect(p.category).toBe("");
  });
});

describe("buildProductDetail", () => {
  it("builds gallery/units/rating from DTO fields (no invented copy when absent)", () => {
    const detail = buildProductDetail({ ...dto, relatedIds: ["58b"] }, "Rice & Grains");
    expect(detail.eyebrow).toBe("Rice & Grains");
    expect(detail.gallery).toHaveLength(2);
    expect(detail.units).toEqual([{ label: "5 kg bag", price: 420, orig: 500 }]);
    expect(detail.rating).toEqual({ value: "4.5", count: 2 });
    expect(detail.sku).toBe("RICE-5KG");
    expect(detail.description).toBe("Polished everyday miniket rice.");
  });
  it("omits rating with zero reviews and uses an honest empty-description fallback", () => {
    const detail = buildProductDetail({ ...dto, reviewCount: 0, ratingAvg: 0, description: "", relatedIds: [] }, "");
    expect(detail.rating).toBeUndefined();
    expect(detail.description).toMatch(/No description/);
  });
});

describe("toReview / toCategoryPills", () => {
  it("maps a review DTO without inventing reviewer identity", () => {
    const r = toReview({
      id: "r1", productId: dto.id, userId: "u1", rating: 5, comment: "Great",
      verifiedPurchase: true, createdAt: "2026-12-21T00:00:00.000Z", updatedAt: "2026-12-21T00:00:00.000Z",
    });
    expect(r).toMatchObject({ id: "r1", rating: 5, text: "Great", verifiedPurchase: true });
    expect(r.date).toContain("December");
  });
  it("puts an All pill first and uses slugs as filter values", () => {
    const pills = toCategoryPills([
      { id: "c1", name: "Dairy & Eggs", slug: "dairy-eggs", image: null, sortOrder: 40, isActive: true, createdAt: dto.createdAt, updatedAt: dto.updatedAt },
    ]);
    expect(pills[0]).toEqual({ name: "All", label: "All Products", image: null });
    expect(pills[1]).toMatchObject({ name: "dairy-eggs", label: "Dairy & Eggs" });
  });
});

describe("fetchProducts", () => {
  it("hits /api/v1/products with the server shop query params", async () => {
    // Demo catalogue is default-on; opt out so this exercises the API path.
    vi.stubEnv("NEXT_PUBLIC_DEMO_CATALOGUE", "false");
    vi.resetModules();
    const { fetchProducts: fetchProductsFromApi } = await import("../catalogue");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      success: true,
      data: [dto],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchProductsFromApi({ q: "rice", category: "rice-grains", min: 10000, stores: "a,b", sale: "1", sort: "discount", page: 1, limit: 100 });
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain("/api/v1/products?");
    expect(url).toContain("q=rice");
    expect(url).toContain("category=rice-grains");
    expect(url).toContain("min=10000");
    expect(url).toContain("sale=1");
    expect(result.items).toHaveLength(1);
    expect(result.meta.total).toBe(1);
  });
});
