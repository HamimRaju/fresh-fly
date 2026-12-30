/**
 * Phase 4 unit tests — pure logic only (no DB, no app import):
 * SSLCommerz signature/conversion helpers, order/payment state machines,
 * checkout validator strictness.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const {
  computeVerifySign,
  verifyIpnSignatureWith,
  poishaToTakaString,
  takaStringToPoisha,
  generateTranId,
  HttpSslCommerzClient,
} =
  await import("../../src/integrations/sslcommerz/client.js");
const {
  canCustomerCancel,
  canTransitionOrder,
  canTransitionPayment,
  mapIpnStatus,
} = await import("../../src/modules/orders/state-machine.js");
const { checkoutSchema, addressSchema } = await import("../../src/modules/orders/orders.validator.js");
const { DEMO_CHECKOUT_PRODUCTS, getDemoCheckoutProduct } = await import("../../src/modules/orders/demo-catalogue.js");

const PASS = "test-store-password";

function signedPayload(fields: Record<string, string>): Record<string, string> {
  const payload = { ...fields, verify_key: Object.keys(fields).join(",") };
  return { ...payload, verify_sign: computeVerifySign(payload, PASS) };
}

describe("sslcommerz verify_sign (official md5 algorithm)", () => {
  it("accepts a correctly signed payload", () => {
    const p = signedPayload({ tran_id: "FF123", amount: "103.00", status: "VALID", currency: "BDT" });
    assert.equal(verifyIpnSignatureWith(p, PASS), true);
  });

  it("rejects tampered amount / status / tran_id", () => {
    const p = signedPayload({ tran_id: "FF123", amount: "103.00", status: "VALID" });
    assert.equal(verifyIpnSignatureWith({ ...p, amount: "1.00" }, PASS), false);
    assert.equal(verifyIpnSignatureWith({ ...p, status: "FAILED" }, PASS), false);
    assert.equal(verifyIpnSignatureWith({ ...p, tran_id: "FF999" }, PASS), false);
  });

  it("rejects signature made with the wrong password and missing fields", () => {
    const p = signedPayload({ tran_id: "FF123", amount: "10.00" });
    assert.equal(verifyIpnSignatureWith(p, "other-password"), false);
    assert.equal(verifyIpnSignatureWith({ tran_id: "FF123" }, PASS), false);
    assert.equal(verifyIpnSignatureWith(p, ""), false);
  });
});

describe("poisha <-> taka conversion (integer exact)", () => {
  it("converts poisha to taka strings", () => {
    assert.equal(poishaToTakaString(10300), "103.00");
    assert.equal(poishaToTakaString(10001), "100.01");
    assert.equal(poishaToTakaString(5), "0.05");
    assert.equal(poishaToTakaString(0), "0.00");
  });

  it("parses taka strings back to poisha", () => {
    assert.equal(takaStringToPoisha("103.00"), 10300);
    assert.equal(takaStringToPoisha("103"), 10300);
    assert.equal(takaStringToPoisha("0.5"), 50);
    assert.equal(takaStringToPoisha("abc"), null);
    assert.equal(takaStringToPoisha("1.234"), null);
    assert.equal(takaStringToPoisha("-5.00"), null);
  });

  it("round-trips exactly", () => {
    for (const p of [0, 1, 99, 100, 101, 9999, 123456789]) {
      assert.equal(takaStringToPoisha(poishaToTakaString(p)), p);
    }
  });
});

describe("tran_id generation", () => {
  it("is unique-ish, <=30 chars, gateway-safe charset", () => {
    const ids = new Set(Array.from({ length: 200 }, () => generateTranId()));
    assert.ok(ids.size > 190);
    for (const id of ids) {
      assert.ok(id.length <= 30 && id.length > 0);
      assert.match(id, /^[A-Z0-9]+$/);
    }
  });
});

describe("HTTP SSLCommerz client with mocked fetch", () => {
  const sessionInput = {
    tranId: "FFTEST123",
    amountPoisha: 12345,
    currency: "BDT" as const,
    successUrl: "https://api.example.test/api/v1/payments/success",
    failUrl: "https://api.example.test/api/v1/payments/fail",
    cancelUrl: "https://api.example.test/api/v1/payments/cancel",
    ipnUrl: "https://api.example.test/api/v1/payments/ipn",
    customer: { name: "Test", email: "test@example.test", phone: "01712345678", address1: "Road 1", city: "Dhaka" },
    shipping: { name: "Test", address1: "Road 1", city: "Dhaka" },
    productNames: ["Fresh tomatoes"],
    itemCount: 1,
  };

  it("initiates a sandbox hosted session with documented amount and callback parameters", async () => {
    let capturedUrl = "";
    let capturedForm = "";
    const client = new HttpSslCommerzClient(
      { storeId: "sandbox-store", storePassword: "sandbox-password", sandbox: true },
      (async (input, init) => {
        capturedUrl = String(input);
        capturedForm = String(init?.body);
        return new Response(JSON.stringify({
          status: "SUCCESS",
          GatewayPageURL: "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?session=test",
        }), { status: 200 });
      }) as typeof fetch,
    );

    const result = await client.initiateSession(sessionInput);
    const form = new URLSearchParams(capturedForm);
    assert.equal(capturedUrl, "https://sandbox.sslcommerz.com/gwprocess/v4/api.php");
    assert.equal(form.get("total_amount"), "123.45");
    assert.equal(form.get("currency"), "BDT");
    assert.equal(form.get("tran_id"), "FFTEST123");
    assert.equal(form.get("success_url"), sessionInput.successUrl);
    assert.equal(form.get("fail_url"), sessionInput.failUrl);
    assert.equal(form.get("cancel_url"), sessionInput.cancelUrl);
    assert.equal(form.get("ipn_url"), sessionInput.ipnUrl);
    // No postcode in the input: the gateway requires one, so we default to 1000.
    assert.equal(form.get("ship_postcode"), "1000");
    assert.equal(form.get("cus_postcode"), "1000");
    assert.equal(result.gatewayPageUrl, "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?session=test");
  });

  it("rejects missing credentials, below-minimum amount and unexpected gateway origins without external calls", async () => {
    let calls = 0;
    const request = (async () => {
      calls += 1;
      return new Response(JSON.stringify({
        status: "SUCCESS",
        GatewayPageURL: "https://attacker.example.test/pay",
      }), { status: 200 });
    }) as typeof fetch;
    const missing = new HttpSslCommerzClient({ sandbox: true }, request);
    assert.equal(missing.isConfigured(), false);
    await assert.rejects(() => missing.initiateSession(sessionInput));

    const configured = new HttpSslCommerzClient(
      { storeId: "sandbox-store", storePassword: "sandbox-password", sandbox: true },
      request,
    );
    await assert.rejects(() => configured.initiateSession({ ...sessionInput, amountPoisha: 999 }));
    assert.equal(calls, 0);
    await assert.rejects(() => configured.initiateSession(sessionInput), /invalid checkout URL/i);
    assert.equal(calls, 1);
    const unexpectedPort = new HttpSslCommerzClient(
      { storeId: "sandbox-store", storePassword: "sandbox-password", sandbox: true },
      (async () => new Response(JSON.stringify({
        status: "SUCCESS",
        GatewayPageURL: "https://sandbox.sslcommerz.com:8443/gwprocess/v4/gw.php?session=test",
      }), { status: 200 })) as typeof fetch,
    );
    await assert.rejects(() => unexpectedPort.initiateSession(sessionInput), /invalid checkout URL/i);
  });

  it("validates through the sandbox validation API and returns only mapped fields", async () => {
    let capturedUrl = "";
    const client = new HttpSslCommerzClient(
      { storeId: "sandbox-store", storePassword: "sandbox-password", sandbox: true },
      (async (input) => {
        capturedUrl = String(input);
        return new Response(JSON.stringify({
          status: "VALID",
          tran_id: "FFTEST123",
          val_id: "VAL123",
          amount: "123.45",
          currency: "BDT",
          bank_tran_id: "BANK123",
          card_brand: "VISA",
        }), { status: 200 });
      }) as typeof fetch,
    );
    const result = await client.validateTransaction("VAL123");
    const url = new URL(capturedUrl);
    assert.equal(url.origin, "https://sandbox.sslcommerz.com");
    assert.equal(url.pathname, "/validator/api/validationserverAPI.php");
    assert.equal(url.searchParams.get("val_id"), "VAL123");
    assert.equal(url.searchParams.get("store_id"), "sandbox-store");
    assert.equal(url.searchParams.get("format"), "json");
    assert.equal(result.tranId, "FFTEST123");
    assert.equal(result.amount, "123.45");
    assert.equal(result.currency, "BDT");
  });
});

describe("order state machine", () => {
  it("allows the canonical lifecycle and rejects jumps backwards", () => {
    assert.equal(canTransitionOrder("pending_payment", "confirmed"), true);
    assert.equal(canTransitionOrder("pending_payment", "cancelled"), true);
    assert.equal(canTransitionOrder("confirmed", "processing"), true);
    assert.equal(canTransitionOrder("processing", "out_for_delivery"), true);
    assert.equal(canTransitionOrder("out_for_delivery", "delivered"), true);
    assert.equal(canTransitionOrder("delivered", "cancelled"), false);
    assert.equal(canTransitionOrder("cancelled", "confirmed"), false);
    assert.equal(canTransitionOrder("pending_payment", "delivered"), false);
  });

  it("customer cancel: unpaid ssl pending or unpaid cod confirmed only", () => {
    assert.equal(canCustomerCancel({ status: "pending_payment", paymentMethod: "sslcommerz", paymentStatus: "unpaid" }), true);
    assert.equal(canCustomerCancel({ status: "confirmed", paymentMethod: "cod", paymentStatus: "unpaid" }), true);
    assert.equal(canCustomerCancel({ status: "confirmed", paymentMethod: "sslcommerz", paymentStatus: "paid" }), false);
    assert.equal(canCustomerCancel({ status: "processing", paymentMethod: "cod", paymentStatus: "unpaid" }), false);
    assert.equal(canCustomerCancel({ status: "delivered", paymentMethod: "cod", paymentStatus: "paid" }), false);
    assert.equal(canCustomerCancel({ status: "cancelled", paymentMethod: "cod", paymentStatus: "unpaid" }), false);
  });

  it("payment attempts transition forward only; paid never downgrades", () => {
    assert.equal(canTransitionPayment("initiated", "paid"), true);
    assert.equal(canTransitionPayment("initiated", "failed"), true);
    assert.equal(canTransitionPayment("paid", "failed"), false);
    assert.equal(canTransitionPayment("paid", "cancelled"), false);
    assert.equal(canTransitionPayment("failed", "paid"), false);
    assert.equal(canTransitionPayment("paid", "refund_pending"), true);
  });

  it("maps IPN status words", () => {
    assert.equal(mapIpnStatus("VALID"), "VALID");
    assert.equal(mapIpnStatus("failed"), "FAILED");
    assert.equal(mapIpnStatus("CANCELLED"), "CANCELLED");
    assert.equal(mapIpnStatus("EXPIRED"), "EXPIRED");
    assert.equal(mapIpnStatus("UNATTEMPTED"), "UNATTEMPTED");
    assert.equal(mapIpnStatus("whatever"), "UNKNOWN");
  });
});

describe("checkout validator (server is source of truth)", () => {
  const good = {
    address: { name: "Asha", phone: "01712345678", street: "Road 1", city: "Dhaka" },
    paymentMethod: "cod",
    idempotencyKey: "key-12345678",
  };

  it("accepts a valid checkout and defaults delivery method", () => {
    const parsed = checkoutSchema.parse(good);
    assert.equal(parsed.deliveryMethod, "standard");
  });

  it("accepts only ID/quantity demo line fields; never accepts client pricing", () => {
    const parsed = checkoutSchema.parse({
      ...good,
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 2 }],
    });
    assert.deepEqual(parsed.demoItems, [{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 2 }]);
    assert.throws(() => checkoutSchema.parse({
      ...good,
      demoItems: [{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 2, pricePoisha: 1 }],
    }));
    assert.throws(() => checkoutSchema.parse({
      ...good,
      demoItems: [{ productId: "demo-product-fresh-tomatoes-1-kg", quantity: 0 }],
    }));
  });

  it("rejects client-supplied prices/totals/status (tamper-proof)", () => {
    assert.throws(() => checkoutSchema.parse({ ...good, totalPoisha: 1 }));
    assert.throws(() => checkoutSchema.parse({ ...good, subtotalPoisha: 1 }));
    assert.throws(() => checkoutSchema.parse({ ...good, status: "delivered" }));
    assert.throws(() => checkoutSchema.parse({ ...good, paymentStatus: "paid" }));
    assert.throws(() => checkoutSchema.parse({ ...good, items: [] }));
  });

  it("validates BD phone and required address fields", () => {
    assert.doesNotThrow(() => addressSchema.parse(good.address));
    assert.doesNotThrow(() => addressSchema.parse({ ...good.address, phone: "+8801712345678" }));
    assert.throws(() => addressSchema.parse({ ...good.address, phone: "12345" }));
    assert.throws(() => addressSchema.parse({ ...good.address, phone: "02712345678" }));
    assert.throws(() => addressSchema.parse({ ...good.address, city: "" }));
    assert.throws(() => addressSchema.parse({ ...good.address, street: "" }));
  });

  it("requires idempotency key and a known payment method", () => {
    const { idempotencyKey: _drop, ...noKey } = good;
    assert.throws(() => checkoutSchema.parse(noKey));
    assert.throws(() => checkoutSchema.parse({ ...good, idempotencyKey: "short" }));
    assert.throws(() => checkoutSchema.parse({ ...good, paymentMethod: "card" }));
    assert.throws(() => checkoutSchema.parse({ ...good, deliveryMethod: "teleport" }));
  });
});

describe("server demo checkout allowlist", () => {
  it("is finite, uniquely keyed, integer-priced, and returns no product for unknown IDs", () => {
    assert.equal(DEMO_CHECKOUT_PRODUCTS.length, 18);
    assert.equal(new Set(DEMO_CHECKOUT_PRODUCTS.map((product) => product.id)).size, 18);
    for (const product of DEMO_CHECKOUT_PRODUCTS) {
      assert.match(product.id, /^demo-product-[a-z0-9-]+$/);
      assert.ok(Number.isSafeInteger(product.pricePoisha) && product.pricePoisha > 0);
      assert.ok(Number.isSafeInteger(product.stockQty) && product.stockQty > 0);
    }
    assert.equal(getDemoCheckoutProduct("demo-product-fresh-tomatoes-1-kg")?.pricePoisha, 10_000);
    assert.equal(getDemoCheckoutProduct("demo-product-not-allowlisted"), null);
  });
});
