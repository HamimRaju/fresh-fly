import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const { computeDiscount, evaluateCoupon } = await import("../../src/modules/coupons/coupons.service.js");
const { priceLines, deliveryFeeFor } = await import("../../src/modules/cart/pricing.service.js");
const {
  addCartItemSchema,
  updateCartItemSchema,
} = await import("../../src/modules/cart/cart.validator.js");
const {
  createCouponSchema,
  validateCouponBodySchema,
} = await import("../../src/modules/coupons/coupons.validator.js");

describe("computeDiscount (integer poisha)", () => {
  it("fixed discount, capped at eligible subtotal", () => {
    assert.equal(
      computeDiscount({ type: "fixed", valuePoisha: 500, valuePercent: null, maxDiscountPoisha: null, eligibleSubtotalPoisha: 25000 }),
      500,
    );
    assert.equal(
      computeDiscount({ type: "fixed", valuePoisha: 99999, valuePercent: null, maxDiscountPoisha: null, eligibleSubtotalPoisha: 25000 }),
      25000,
    );
  });

  it("percent discount with half-up integer rounding", () => {
    // 10% of 9999 = 999.9 → 1000 (half-up), integer math only
    assert.equal(
      computeDiscount({ type: "percent", valuePoisha: null, valuePercent: 10, maxDiscountPoisha: null, eligibleSubtotalPoisha: 9999 }),
      1000,
    );
    // 15% of 10001 = 1500.15 → 1500
    assert.equal(
      computeDiscount({ type: "percent", valuePoisha: null, valuePercent: 15, maxDiscountPoisha: null, eligibleSubtotalPoisha: 10001 }),
      1500,
    );
    // exactly .5 rounds up: 25% of 10002 = 2500.5 → 2501
    assert.equal(
      computeDiscount({ type: "percent", valuePoisha: null, valuePercent: 25, maxDiscountPoisha: null, eligibleSubtotalPoisha: 10002 }),
      2501,
    );
  });

  it("max discount cap applies to percent", () => {
    assert.equal(
      computeDiscount({ type: "percent", valuePoisha: null, valuePercent: 50, maxDiscountPoisha: 1000, eligibleSubtotalPoisha: 100000 }),
      1000,
    );
  });
});

describe("evaluateCoupon window/limits", () => {
  const base = {
    isActive: true, startsAt: null, endsAt: null, minSubtotalPoisha: null,
    usageLimit: null, perUserLimit: null, type: "fixed" as const,
    valuePoisha: 500, valuePercent: null, maxDiscountPoisha: null,
  };
  const ok = { eligibleSubtotalPoisha: 10000, globalUsed: 0, userUsed: 0 };

  it("valid baseline", () => {
    assert.deepEqual(evaluateCoupon(base, ok), { valid: true, discountPoisha: 500 });
  });
  it("inactive / not started / expired / below minimum / no eligible", () => {
    assert.equal(evaluateCoupon({ ...base, isActive: false }, ok).reason, "inactive");
    assert.equal(evaluateCoupon({ ...base, startsAt: new Date(Date.now() + 1000) }, ok).reason, "not_started");
    assert.equal(evaluateCoupon({ ...base, endsAt: new Date(Date.now() - 1000) }, ok).reason, "expired");
    assert.equal(evaluateCoupon({ ...base, minSubtotalPoisha: 20000 }, ok).reason, "below_minimum");
    assert.equal(evaluateCoupon(base, { ...ok, eligibleSubtotalPoisha: 0 }).reason, "no_eligible_items");
  });
  it("global and per-user limits", () => {
    assert.equal(evaluateCoupon({ ...base, usageLimit: 2 }, { ...ok, globalUsed: 2 }).reason, "usage_limit_exceeded");
    assert.equal(evaluateCoupon({ ...base, usageLimit: 2 }, { ...ok, globalUsed: 1 }).valid, true);
    assert.equal(evaluateCoupon({ ...base, perUserLimit: 1 }, { ...ok, userUsed: 1 }).reason, "per_user_limit_exceeded");
  });
});

describe("pricing engine", () => {
  const line = (over: Record<string, unknown>) => ({
    productId: "p1", slug: "s", name: "N", unit: "u", image: null, storeId: "st",
    pricePoisha: 10000, quantity: 2, availableQty: 10, purchasable: true, ...over,
  });

  it("subtotal/total in poisha; unpurchasable lines excluded from totals but visible", () => {
    const b = priceLines([
      line({}) as never,
      line({ productId: "p2", pricePoisha: 5000, quantity: 1, purchasable: false, unavailableReason: "out_of_stock" }) as never,
    ], { discountPoisha: 500 });
    assert.equal(b.subtotalPoisha, 20000);
    assert.equal(b.discountPoisha, 500);
    assert.equal(b.deliveryFeePoisha, null);
    assert.equal(b.totalPoisha, 19500);
    assert.equal(b.itemCount, 2);
    assert.equal(b.lines.length, 2);
    assert.equal(b.currency, "BDT");
  });

  it("discount never exceeds subtotal; delivery fee only when configured+requested", () => {
    const b = priceLines([line({ quantity: 1 }) as never], { discountPoisha: 999999 });
    assert.equal(b.totalPoisha, 0);
    // env in tests has no delivery fees configured → null, never invented
    assert.equal(deliveryFeeFor("standard"), null);
    assert.equal(deliveryFeeFor("express"), null);
    assert.equal(deliveryFeeFor(undefined), null);
    assert.equal(deliveryFeeFor(null), null);
  });
});

describe("validators reject tampering", () => {
  it("cart add rejects client price/discount/total/store fields", () => {
    const id = "a".repeat(24);
    assert.equal(addCartItemSchema.safeParse({ productId: id, quantity: 1 }).success, true);
    for (const extra of [{ pricePoisha: 1 }, { totalPoisha: 1 }, { discountPoisha: 1 }, { storeId: "x" }]) {
      assert.equal(addCartItemSchema.safeParse({ productId: id, quantity: 1, ...extra }).success, false);
    }
    assert.equal(addCartItemSchema.safeParse({ productId: "nope", quantity: 1 }).success, false);
    assert.equal(addCartItemSchema.safeParse({ productId: id, quantity: 0 }).success, false);
    assert.equal(addCartItemSchema.safeParse({ productId: id, quantity: 1.5 }).success, false);
    assert.equal(addCartItemSchema.safeParse({ productId: id, quantity: -1 }).success, false);
  });

  it("update quantity 0 allowed (remove semantics), negatives/floats rejected", () => {
    assert.equal(updateCartItemSchema.safeParse({ quantity: 0 }).success, true);
    assert.equal(updateCartItemSchema.safeParse({ quantity: -1 }).success, false);
    assert.equal(updateCartItemSchema.safeParse({ quantity: 2.5 }).success, false);
  });

  it("coupon create requires exactly the value field for its type; validate body is code-only", () => {
    assert.equal(createCouponSchema.safeParse({ code: "SAVE10", type: "percent", valuePercent: 10 }).success, true);
    assert.equal(createCouponSchema.safeParse({ code: "SAVE10", type: "percent", valuePoisha: 100 }).success, false);
    assert.equal(createCouponSchema.safeParse({ code: "SAVE10", type: "fixed", valuePoisha: 100, valuePercent: 10 }).success, false);
    assert.equal(createCouponSchema.safeParse({ code: "SAVE10", type: "fixed" }).success, false);
    assert.equal(createCouponSchema.safeParse({ code: "S", type: "fixed", valuePoisha: 100, usedCount: 99 }).success, false);
    assert.equal(validateCouponBodySchema.safeParse({ code: "X", discountPoisha: 9999 }).success, false);
    assert.equal(validateCouponBodySchema.safeParse({ code: "X" }).success, true);
  });
});
