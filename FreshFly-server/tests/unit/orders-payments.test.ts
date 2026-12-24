/**
 * Phase 4 unit tests — pure logic only (no DB, no app import):
 * SSLCommerz signature/conversion helpers, order/payment state machines,
 * checkout validator strictness.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const { computeVerifySign, verifyIpnSignatureWith, poishaToTakaString, takaStringToPoisha, generateTranId } =
  await import("../../src/integrations/sslcommerz/client.js");
const {
  canCustomerCancel,
  canTransitionOrder,
  canTransitionPayment,
  mapIpnStatus,
} = await import("../../src/modules/orders/state-machine.js");
const { checkoutSchema, addressSchema } = await import("../../src/modules/orders/orders.validator.js");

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
