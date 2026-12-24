import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

// Pure modules only (no DB connections opened): slug, product model helpers
// are type/schema-level, validators, delivery matcher, store transitions.
const { productSlugBase, slugify, uniqueSlug } = await import("../../src/common/slug.js");
const { availableQty, discountRatio } = await import("../../src/modules/products/products.model.js");
const { parseStoreFilter } = await import("../../src/modules/products/products.service.js");
const {
  bulkUpdateProductsSchema,
  createProductSchema,
  shopQuerySchema,
} = await import("../../src/modules/products/products.validator.js");
const { canTransitionStore } = await import("../../src/modules/stores/stores.model.js");
const { matchCoverage } = await import("../../src/modules/delivery/delivery.service.js");
const { planSeedSlugs, seedFileSchema } = await import("../../src/scripts/seed-catalogue.js");
const { assertSafeSeedTarget } = await import("../../src/scripts/seed-safety.js");

describe("slugify / uniqueSlug", () => {
  it("slugifies names deterministically", () => {
    assert.equal(slugify("Fresh Vegetables!" ), "fresh-vegetables");
    assert.equal(slugify("  Café 100% Arabica  "), "cafe-100-arabica");
    assert.equal(slugify("!!!"), "item");
    assert.equal(slugify("A".repeat(100)).length <= 80, true);
  });

  it("dedupes with numeric suffixes", async () => {
    const taken = new Set(["milk", "milk-2"]);
    assert.equal(await uniqueSlug("milk", async (s) => taken.has(s)), "milk-3");
    assert.equal(await uniqueSlug("egg", async (s) => taken.has(s)), "egg");
  });

  it("qualifies product slug bases by store while keeping them deterministic", () => {
    assert.equal(productSlugBase("green-mart", "Tomato 1kg"), "green-mart-tomato-1kg");
    assert.notEqual(productSlugBase("green-mart", "Tomato 1kg"), productSlugBase("fresh-market", "Tomato 1kg"));
  });
});

describe("inventory + discount derivations", () => {
  it("availableQty floors at zero", () => {
    assert.equal(availableQty({ stockQty: 10, reservedQty: 4 }), 6);
    assert.equal(availableQty({ stockQty: 2, reservedQty: 5 }), 0);
  });

  it("discountRatio is 0 unless compareAt exceeds price", () => {
    assert.equal(discountRatio({ pricePoisha: 5000, compareAtPoisha: 10000 }), 0.5);
    assert.equal(discountRatio({ pricePoisha: 5000, compareAtPoisha: 5000 }), 0);
    assert.equal(discountRatio({ pricePoisha: 5000, compareAtPoisha: null }), 0);
    assert.equal(discountRatio({ pricePoisha: 5000 }), 0);
  });
});

describe("validators", () => {
  it("shop query rejects min>max and unknown sorts, accepts shop URL params verbatim", () => {
    const ok = shopQuerySchema.safeParse({ q: "milk", category: "dairy", sort: "price-asc", min: "100", max: "5000", stores: "a,b", sale: "1", page: "2", limit: "10" });
    assert.equal(ok.success, true);
    assert.equal(shopQuerySchema.safeParse({ min: 500, max: 100 }).success, false);
    assert.equal(shopQuerySchema.safeParse({ sort: "cheapest" }).success, false);
    assert.equal(shopQuerySchema.safeParse({ limit: 101 }).success, false);
  });

  it("product create rejects client storeId and compareAt<price (strict, poisha ints)", () => {
    const base = { name: "Milk", unit: "1L", pricePoisha: 5000, categoryId: "507f1f77bcf86cd799439011" };
    assert.equal(createProductSchema.safeParse(base).success, true);
    assert.equal(createProductSchema.parse({ ...base, sku: "milk-1" }).sku, "MILK-1");
    assert.equal(createProductSchema.safeParse({ ...base, sku: "bad sku" }).success, false);
    assert.equal(createProductSchema.safeParse({ ...base, storeId: "evil" }).success, false);
    assert.equal(createProductSchema.safeParse({ ...base, reservedQty: 9 }).success, false);
    assert.equal(createProductSchema.safeParse({ ...base, compareAtPoisha: 4000 }).success, false);
    assert.equal(createProductSchema.safeParse({ ...base, pricePoisha: 0 }).success, false);
    assert.equal(createProductSchema.safeParse({ ...base, pricePoisha: 49.99 }).success, false);
  });

  it("bulk requires at least one updatable field per item", () => {
    const productId = "507f1f77bcf86cd799439011";
    assert.equal(bulkUpdateProductsSchema.safeParse({ items: [{ id: productId, status: "active" }] }).success, true);
    assert.equal(bulkUpdateProductsSchema.safeParse({ items: [{ id: productId }] }).success, false);
    assert.equal(bulkUpdateProductsSchema.safeParse({ items: [] }).success, false);
    assert.equal(bulkUpdateProductsSchema.safeParse({ items: [{ id: productId, stockQty: 1, storeId: "x" }] }).success, false);
  });

  it("parseStoreFilter trims, drops blanks, caps at 20", () => {
    assert.deepEqual(parseStoreFilter(" a, b ,,c "), ["a", "b", "c"]);
    assert.deepEqual(parseStoreFilter(undefined), []);
    assert.equal(parseStoreFilter(Array(30).fill("s").join(",")).length, 20);
  });
});

describe("store status transitions", () => {
  it("supports review outcomes and verified/suspended activation transitions", () => {
    assert.equal(canTransitionStore("pending", "verified"), true);
    assert.equal(canTransitionStore("pending", "rejected"), true);
    assert.equal(canTransitionStore("pending", "suspended"), true);
    assert.equal(canTransitionStore("verified", "suspended"), true);
    assert.equal(canTransitionStore("suspended", "verified"), true);
    assert.equal(canTransitionStore("rejected", "pending"), true);
    assert.equal(canTransitionStore("verified", "pending"), false);
    assert.equal(canTransitionStore("suspended", "pending"), false);
  });
});

describe("delivery coverage matcher", () => {
  const areas = ["Dhaka", "Uttara", "Mirpur"];
  it("matches case-insensitively in both directions", () => {
    assert.equal(matchCoverage("uttara, dhaka", areas).covered, true);
    assert.equal(matchCoverage("DHAKA", areas).matchedArea, "Dhaka");
    assert.equal(matchCoverage("Sylhet", areas).covered, false);
    assert.equal(matchCoverage("", areas).covered, false);
    assert.equal(matchCoverage("Dhaka", []).covered, false);
  });
});

describe("seed plan", () => {
  it("plans slugs for seed file entries", () => {
    const plan = planSeedSlugs({
      categories: [{ name: "Fresh Vegetables" }],
      stores: [{ name: "Green Mart" }],
      products: [{ name: "Tomato 1kg", unit: "1kg", pricePoisha: 100, category: "fresh-vegetables", store: "green-mart" }],
    });
    assert.deepEqual(plan, {
      categories: ["fresh-vegetables"],
      stores: ["green-mart"],
      products: ["green-mart-tomato-1kg"],
    });
  });

  it("accepts the prepared catalogue and rejects broken references or active products", async () => {
    const { readFile } = await import("node:fs/promises");
    const seedPath = new URL("../../seeds/initial-catalogue.json", import.meta.url);
    const preparedSeed = JSON.parse(await readFile(seedPath, "utf8"));
    const parsed = seedFileSchema.safeParse(preparedSeed);
    assert.equal(parsed.success, true);

    const seed = seedFileSchema.parse(preparedSeed);
    const firstProduct = seed.products?.[0];
    assert.ok(firstProduct);
    assert.equal(seedFileSchema.safeParse({
      ...seed,
      products: [{ ...firstProduct, category: "Unknown Category" }],
    }).success, false);
    assert.equal(seedFileSchema.safeParse({
      ...seed,
      products: [{ ...firstProduct, status: "active" }],
    }).success, false);
    assert.equal(seedFileSchema.safeParse({
      ...seed,
      categories: [...(seed.categories ?? []), { name: "Fresh Produce!" }],
    }).success, false);
    assert.equal(seedFileSchema.safeParse({
      ...seed,
      products: [firstProduct, firstProduct],
    }).success, false);
  });
});

describe("catalogue seed target guard", () => {
  const safeTarget = {
    nodeEnv: "development",
    databaseName: "freshfly_dev",
    configuredDatabaseName: "freshfly_dev",
    mongoUri: "mongodb+srv://cluster.example.mongodb.net/freshfly_dev",
    confirmedTarget: "freshfly_dev@cluster.example.mongodb.net",
  };

  it("accepts only an explicitly confirmed non-production target", () => {
    assert.doesNotThrow(() => assertSafeSeedTarget(safeTarget));
    assert.throws(() => assertSafeSeedTarget({ ...safeTarget, nodeEnv: "production" }));
    assert.throws(() => assertSafeSeedTarget({ ...safeTarget, databaseName: "freshfly" }));
    assert.throws(() => assertSafeSeedTarget({ ...safeTarget, confirmedTarget: "wrong-target" }));
    assert.throws(() =>
      assertSafeSeedTarget({
        ...safeTarget,
        mongoUri: "mongodb://unknown-host.example/freshfly_dev",
      }),
    );
  });
});
