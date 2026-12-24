import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const {
  adminUserListSchema,
  adminUserUpdateSchema,
  adminOrderListSchema,
  adminOrderStatusSchema,
  adminPaymentListSchema,
  adminReportQuerySchema,
  adminReviewListSchema,
  adminDeliveryConfigSchema,
} = await import("../../src/modules/admin/admin.validator.js");
const { reportUtcRange, isRecognizedRevenue } = await import(
  "../../src/modules/store-manager/reporting.logic.js"
);

describe("admin user management contracts", () => {
  it("supports bounded search/filter pagination and rejects unknown query keys", () => {
    assert.deepEqual(adminUserListSchema.parse({ q: "buyer", role: "customer", page: "2", limit: "50" }), {
      q: "buyer",
      role: "customer",
      page: 2,
      limit: 50,
    });
    assert.throws(() => adminUserListSchema.parse({ storeId: "foreign" }));
    assert.throws(() => adminUserListSchema.parse({ limit: "101" }));
  });

  it("allows only role/status changes and rejects mass assignment or empty updates", () => {
    assert.deepEqual(adminUserUpdateSchema.parse({ role: "store_manager", status: "active" }), {
      role: "store_manager",
      status: "active",
    });
    for (const body of [{}, { role: "root" }, { status: "banned" }, { userId: "other", role: "admin" }]) {
      assert.throws(() => adminUserUpdateSchema.parse(body));
    }
  });
});

describe("admin order/payment oversight contracts", () => {
  it("filters cross-store orders but rejects payment authority and arbitrary fields", () => {
    assert.equal(adminOrderListSchema.parse({ status: "confirmed", page: "1" }).status, "confirmed");
    assert.throws(() => adminOrderListSchema.parse({ paymentStatus: "refunded" }));
    assert.throws(() => adminOrderStatusSchema.parse({ status: "confirmed", paymentStatus: "paid" }));
    assert.throws(() => adminPaymentListSchema.parse({ status: "paid", from: "2026-01-01" }));
  });

  it("requires real, ordered report dates", () => {
    assert.equal(adminReportQuerySchema.safeParse({ from: "2026-02-28", to: "2026-03-01" }).success, true);
    assert.equal(adminReportQuerySchema.safeParse({ from: "2026-02-30", to: "2026-03-01" }).success, false);
    assert.equal(adminReportQuerySchema.safeParse({ from: "2026-03-02", to: "2026-03-01" }).success, false);
    assert.deepEqual(reportUtcRange("2026-01-01", "2026-01-01"), {
      from: new Date("2025-12-31T18:00:00.000Z"),
      toExclusive: new Date("2026-01-01T18:00:00.000Z"),
    });
  });
});

describe("admin catalogue and delivery contracts", () => {
  it("constrains review filters and poisha-based delivery settings", () => {
    assert.equal(adminReviewListSchema.safeParse({ minRating: 4, maxRating: 5 }).success, true);
    assert.equal(adminReviewListSchema.safeParse({ minRating: 5, maxRating: 2 }).success, false);
    assert.equal(adminDeliveryConfigSchema.safeParse({ standardFeePoisha: 123, coverageAreas: ["Dhaka"] }).success, true);
    assert.equal(adminDeliveryConfigSchema.safeParse({ expressFeePoisha: -1 }).success, false);
    assert.equal(adminDeliveryConfigSchema.safeParse({ deliveryFee: 99 }).success, false);
  });
});

describe("platform recognized revenue policy", () => {
  it("excludes unsettled, cancelled, risk-held, and refunded records", () => {
    const base = {
      orderStatus: "confirmed",
      paymentMethod: "sslcommerz",
      paymentStatus: "paid",
      paymentAttemptStatuses: ["paid"],
    };
    assert.equal(isRecognizedRevenue(base), true);
    assert.equal(isRecognizedRevenue({ ...base, orderStatus: "cancelled" }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentStatus: "unpaid" }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentAttemptStatuses: ["initiated"] }), false);
    assert.equal(isRecognizedRevenue({ ...base, paymentAttemptStatuses: ["paid", "refunded"] }), false);
    assert.equal(isRecognizedRevenue({ ...base, hasRiskHold: true }), false);
    assert.equal(
      isRecognizedRevenue({
        orderStatus: "delivered",
        paymentMethod: "cod",
        paymentStatus: "paid",
        paymentAttemptStatuses: [],
      }),
      true,
    );
    assert.equal(
      isRecognizedRevenue({
        orderStatus: "delivered",
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        paymentAttemptStatuses: [],
      }),
      false,
    );
  });
});
