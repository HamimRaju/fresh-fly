import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCheckoutPayload, canCustomerCancelOrder, canRetryPayment, createOrder,
  fetchPaymentInfo, fetchPaymentStatus, initiatePayment, newIdempotencyKey, retryPayment, type OrderDto,
} from "../orders-api";

const ADDR_ID = "64b0000000000000000000aa";
const ORDER_ID = "64b0000000000000000000bb";

const order = (over: Partial<OrderDto> = {}): OrderDto => ({
  id: ORDER_ID,
  publicOrderNo: "FF-1001",
  items: [],
  totals: { subtotalPoisha: 42000, discountPoisha: 0, deliveryFeePoisha: null, totalPoisha: 42000 },
  genuineSubtotalPoisha: 42000,
  genuineTotalPoisha: 42000,
  currency: "BDT",
  address: { name: "Alex", phone: "01711234567", street: "House 12", apartment: null, area: null, city: "Dhaka", postalCode: null, notes: null },
  deliveryMethod: "standard",
  paymentMethod: "cod",
  status: "confirmed",
  paymentStatus: "unpaid",
  couponCode: null,
  fulfilmentGroups: [],
  paymentExpiresAt: null,
  demoCheckout: false,
  isTestData: false,
  placedAt: "2026-12-24T00:00:00.000Z",
  createdAt: "2026-12-24T00:00:00.000Z",
  updatedAt: "2026-12-24T00:00:00.000Z",
  ...over,
});

afterEach(() => vi.unstubAllGlobals());

function stubFetchOk(body: unknown, status = 201) {
  const fn = vi.fn(async () => new Response(JSON.stringify({ success: true, data: body }), {
    status, headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("buildCheckoutPayload (strict server contract)", () => {
  it("saved-address mode sends addressId only — no prices/totals/status", () => {
    const payload = buildCheckoutPayload({
      selection: { addressId: ADDR_ID },
      deliveryMethod: "express",
      paymentMethod: "cod",
      idempotencyKey: "checkout-12345678",
    });
    expect(payload).toEqual({
      addressId: ADDR_ID, deliveryMethod: "express", paymentMethod: "cod", idempotencyKey: "checkout-12345678",
    });
    expect(payload).not.toHaveProperty("address");
    expect(payload).not.toHaveProperty("totalPoisha");
  });
  it("inline mode trims, drops blanks, and includes coupon when present", () => {
    const payload = buildCheckoutPayload({
      selection: {
        address: {
          name: " Alex ", phone: "01711234567", street: " House 12 ", city: "Dhaka",
          apartment: " ", area: "", postalCode: undefined, notes: " Call ",
        },
      },
      deliveryMethod: "standard",
      paymentMethod: "sslcommerz",
      couponCode: " SAVE10 ",
      idempotencyKey: "checkout-12345678",
    });
    expect(payload.address).toEqual({
      name: "Alex", phone: "01711234567", street: "House 12", city: "Dhaka", notes: "Call",
    });
    expect(payload.couponCode).toBe("SAVE10");
  });
  it("sends demo product IDs and quantities only, never client prices", () => {
    const payload = buildCheckoutPayload({
      selection: { addressId: ADDR_ID },
      deliveryMethod: "standard",
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 2 }],
      idempotencyKey: "checkout-demo-1234",
    });
    expect(payload.demoItems).toEqual([{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 2 }]);
    expect(payload).not.toHaveProperty("pricePoisha");
    expect(JSON.stringify(payload)).not.toContain("pricePoisha");
  });
  it("rejects both/neither address forms", () => {
    expect(() => buildCheckoutPayload({
      selection: { addressId: ADDR_ID, address: { name: "A", phone: "01711234567", street: "S", city: "Dhaka" } },
      deliveryMethod: "standard", paymentMethod: "cod", idempotencyKey: "checkout-12345678",
    })).toThrow(TypeError);
    expect(() => buildCheckoutPayload({
      selection: {},
      deliveryMethod: "standard", paymentMethod: "cod", idempotencyKey: "checkout-12345678",
    })).toThrow(TypeError);
  });
  it("newIdempotencyKey meets the 8–128 server bounds", () => {
    const key = newIdempotencyKey();
    expect(key.length).toBeGreaterThanOrEqual(8);
    expect(key.length).toBeLessThanOrEqual(128);
  });
});

describe("customer-cancel / payment-retry eligibility (mirrors server rules)", () => {
  it("canCustomerCancelOrder: unpaid pending_payment or confirmed COD only", () => {
    expect(canCustomerCancelOrder(order({ status: "pending_payment", paymentMethod: "sslcommerz" }))).toBe(true);
    expect(canCustomerCancelOrder(order({ status: "confirmed", paymentMethod: "cod" }))).toBe(true);
    expect(canCustomerCancelOrder(order({ status: "confirmed", paymentMethod: "sslcommerz" }))).toBe(false);
    expect(canCustomerCancelOrder(order({ status: "processing", paymentMethod: "cod" }))).toBe(false);
    expect(canCustomerCancelOrder(order({ status: "pending_payment", paymentStatus: "paid" }))).toBe(false);
  });
  it("canRetryPayment: unpaid SSLCommerz pending_payment only", () => {
    expect(canRetryPayment(order({ status: "pending_payment", paymentMethod: "sslcommerz" }))).toBe(true);
    expect(canRetryPayment(order({ status: "pending_payment", paymentMethod: "cod" }))).toBe(false);
    expect(canRetryPayment(order({ status: "pending_payment", paymentMethod: "sslcommerz", paymentStatus: "paid" }))).toBe(false);
  });
});

describe("order/payment endpoints via centralized client", () => {
  it("POST /orders sends the strict payload to /api/v1/orders", async () => {
    const fn = stubFetchOk(order());
    await createOrder(buildCheckoutPayload({
      selection: { addressId: ADDR_ID }, deliveryMethod: "standard", paymentMethod: "cod",
      idempotencyKey: "checkout-12345678",
    }));
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/api/v1/orders");
    expect(init.method).toBe("POST");
    expect(String(init.body)).not.toContain("totalPoisha");
  });
  it("initiate sends { orderId } only; retry uses the order id path", async () => {
    const fn = stubFetchOk({ gatewayUrl: "https://sandbox.sslcommerz.com/x", tranId: "FF1", orderId: ORDER_ID, publicOrderNo: "FF-1001", amountPoisha: 42000 });
    await initiatePayment(ORDER_ID);
    await retryPayment(ORDER_ID);
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain("/api/v1/payments/initiate");
    expect(calls[0][1].body).toBe(JSON.stringify({ orderId: ORDER_ID }));
    expect(calls[1][0]).toContain(`/api/v1/payments/retry/${ORDER_ID}`);
    expect(calls[1][1].method).toBe("POST");
  });
  it("fetches owner-scoped payment status and attempt information through the API client", async () => {
    const status = {
      orderId: ORDER_ID,
      publicOrderNo: "#FF-001001",
      orderStatus: "pending_payment",
      paymentStatus: "unpaid",
      amountPoisha: 42000,
      currency: "BDT",
      latestAttempt: null,
    };
    const fn = stubFetchOk(status, 200);
    await fetchPaymentStatus(ORDER_ID);
    await fetchPaymentInfo(ORDER_ID);
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain(`/api/v1/payments/orders/${ORDER_ID}/status`);
    expect(calls[1][0]).toContain(`/api/v1/payments/orders/${ORDER_ID}`);
    expect(calls[0][1].credentials).toBe("include");
  });
});
