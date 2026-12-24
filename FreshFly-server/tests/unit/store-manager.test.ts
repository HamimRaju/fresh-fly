import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const { dhakaDateRange, dhakaDateString, isRecognizedRevenue, storeNetMerchandisePoisha } =
  await import("../../src/modules/store-manager/reporting.logic.js");
const { fulfilmentTransitionSchema, storeOrderListQuerySchema, storeReportQuerySchema } =
  await import("../../src/modules/store-manager/store-manager.validator.js");
const { inventoryListQuerySchema, stockAdjustmentSchema } =
  await import("../../src/modules/inventory/inventory.validator.js");

describe("Bangladesh-local report date boundaries", () => {
  it("uses Asia/Dhaka midnight boundaries (UTC+06:00) consistently", () => {
    const range = dhakaDateRange("2026-12-24");
    assert.equal(range.from.toISOString(), "2026-12-23T18:00:00.000Z");
    assert.equal(range.toExclusive.toISOString(), "2026-12-24T18:00:00.000Z");
    assert.equal(dhakaDateString(new Date("2026-12-23T17:59:59.999Z")), "2026-12-23");
    assert.equal(dhakaDateString(new Date("2026-12-23T18:00:00.000Z")), "2026-12-24");
  });

  it("requires valid date-only inputs and bounds reports to 366 calendar days", () => {
    assert.equal(storeReportQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-31" }).success, true);
    assert.equal(storeReportQuerySchema.safeParse({ from: "2026-02-30", to: "2026-03-01" }).success, false);
    assert.equal(storeReportQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success, false);
    assert.equal(storeReportQuerySchema.safeParse({ from: "2025-01-01", to: "2026-01-02" }).success, false);
    assert.equal(storeReportQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-31", storeId: "other" }).success, false);
  });
});

describe("recognized store revenue", () => {
  it("recognizes verified online payment only and excludes holds, failed and refunds", () => {
    const base = {
      orderStatus: "confirmed",
      paymentMethod: "sslcommerz",
      paymentStatus: "paid",
      paymentAttemptStatuses: ["paid"],
    };
    assert.equal(isRecognizedRevenue(base), true);
    assert.equal(isRecognizedRevenue({ ...base, paymentStatus: "unpaid" }), false);
    assert.equal(isRecognizedRevenue({ ...base, hasRiskHold: true }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentAttemptStatuses: ["failed"] }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentAttemptStatuses: ["paid", "refund_pending"] }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentAttemptStatuses: ["refunded"] }), false);
    assert.equal(isRecognizedRevenue({ ...base, orderStatus: "cancelled" }), false);
  });

  it("counts COD only after delivery and collection; prorates discounts with integer poisha", () => {
    const cod = {
      orderStatus: "delivered",
      paymentMethod: "cod",
      paymentStatus: "paid",
      paymentAttemptStatuses: [],
    };
    assert.equal(isRecognizedRevenue(cod), true);
    assert.equal(isRecognizedRevenue({ ...cod, orderStatus: "processing" }), false);
    assert.equal(isRecognizedRevenue({ ...cod, paymentStatus: "unpaid" }), false);
    assert.equal(storeNetMerchandisePoisha(10_000, 30_000, 3_000), 9_000);
    assert.equal(storeNetMerchandisePoisha(1, 3, 1), 1);
    assert.equal(storeNetMerchandisePoisha(10_000, 0, 100), 0);
  });
});

describe("store manager request validation", () => {
  it("rejects privileged or unknown query/body fields", () => {
    assert.equal(storeOrderListQuerySchema.safeParse({ page: "2", limit: "10", status: "confirmed" }).success, true);
    assert.equal(storeOrderListQuerySchema.safeParse({ storeId: "other" }).success, false);
    assert.equal(fulfilmentTransitionSchema.safeParse({ status: "processing" }).success, true);
    assert.equal(fulfilmentTransitionSchema.safeParse({ status: "paid" }).success, false);
    assert.equal(fulfilmentTransitionSchema.safeParse({ status: "delivered", paymentStatus: "paid" }).success, false);
  });

  it("requires bounded, non-zero adjustments with an audit reason", () => {
    assert.equal(stockAdjustmentSchema.safeParse({ delta: 3, reason: "Received delivery" }).success, true);
    assert.equal(stockAdjustmentSchema.safeParse({ delta: -2, reason: "Spoiled units" }).success, true);
    assert.equal(stockAdjustmentSchema.safeParse({ delta: 0, reason: "No change" }).success, false);
    assert.equal(stockAdjustmentSchema.safeParse({ delta: -1 }).success, false);
    assert.equal(stockAdjustmentSchema.safeParse({ delta: 1, reason: "ok", storeId: "other" }).success, false);
    assert.equal(inventoryListQuerySchema.safeParse({ lowStock: "true", page: "1" }).success, true);
    assert.equal(inventoryListQuerySchema.safeParse({ lowStock: "true", status: "draft" }).success, false);
    assert.equal(inventoryListQuerySchema.safeParse({ lowStock: "yes" }).success, false);
    assert.equal(inventoryListQuerySchema.safeParse({ storeId: "other" }).success, false);
  });
});
