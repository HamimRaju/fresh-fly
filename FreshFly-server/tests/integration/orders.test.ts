/**
 * Step 03 Phase 4 — live orders/payments integration tests (real app + Atlas).
 * SSLCommerz is faked at the integrations boundary (a test client implementing
 * the same interface + signature algorithm) — the real gateway is never called
 * and no sandbox/live payment is pretended.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase4-${label}-${suffix}@example.com`;
const uniq = (base: string) => `${base}-${suffix}`;

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getCartModel } = await import("../../src/modules/cart/cart.model.js");
const { getCouponModel, getCouponRedemptionModel } = await import("../../src/modules/coupons/coupons.model.js");
const { getOrderModel } = await import("../../src/modules/orders/orders.model.js");
const { getPaymentModel } = await import("../../src/modules/payments/payments.model.js");
const { initiatePayment, processIpn, processBrowserCallback } = await import("../../src/modules/payments/payments.service.js");
const { expireOrderIfDue } = await import("../../src/modules/orders/orders.service.js");
const { computeVerifySign, poishaToTakaString } = await import("../../src/integrations/sslcommerz/client.js");
const { env } = await import("../../src/config/env.js");
const { dhakaDateString } = await import("../../src/modules/store-manager/reporting.logic.js");
import type {
  InitiateSessionInput,
  SslCommerzClient,
  ValidationResult,
} from "../../src/integrations/sslcommerz/client.js";

const STORE_PASS = "phase4-fake-store-password";
const fakeValidation = new Map<string, ValidationResult>();

const fakeGateway: SslCommerzClient = {
  isConfigured: () => true,
  async initiateSession(input: InitiateSessionInput) {
    return { gatewayPageUrl: `https://sandbox.example.test/pay/${input.tranId}`, sessionKey: "fake-session" };
  },
  async validateTransaction(valId: string): Promise<ValidationResult> {
    const hit = fakeValidation.get(valId);
    if (!hit) throw new Error("no fake validation registered");
    return hit;
  },
  verifyIpnSignature: (payload) => {
    const keys = (payload.verify_key ?? "").split(",").filter(Boolean);
    let concat = "";
    for (const k of keys) concat += payload[k] ?? "";
    return createHash("md5").update(STORE_PASS + concat).digest("hex") === (payload.verify_sign ?? "").toLowerCase();
  },
};

function validIpn(opts: { tranId: string; valId: string; amountPoisha: number; status?: string; riskLevel?: string }): Record<string, string> {
  const fields: Record<string, string> = {
    tran_id: opts.tranId,
    val_id: opts.valId,
    amount: poishaToTakaString(opts.amountPoisha),
    store_amount: poishaToTakaString(opts.amountPoisha),
    status: opts.status ?? "VALID",
    currency: "BDT",
    currency_type: "BDT",
    currency_amount: poishaToTakaString(opts.amountPoisha),
    bank_tran_id: "BANKTRAN123",
    card_brand: "VISA",
    card_type: "VISA-TEST",
    risk_level: opts.riskLevel ?? "0",
    risk_title: "Safe",
    tran_date: "2026-12-23 10:00:00",
    store_id: "teststore",
  };
  const payload = { ...fields, verify_key: Object.keys(fields).join(",") };
  return { ...payload, verify_sign: computeVerifySign(payload, STORE_PASS) };
}

function resignPayload(payload: Record<string, string>, patch: Record<string, string>): Record<string, string> {
  const { verify_sign: _signature, verify_key: _keys, ...fields } = payload;
  const changed = { ...fields, ...patch };
  const signed = { ...changed, verify_key: Object.keys(changed).join(",") };
  return { ...signed, verify_sign: computeVerifySign(signed, STORE_PASS) };
}

function registerValidation(valId: string, tranId: string, amountPoisha: number, over: Partial<ValidationResult> = {}) {
  fakeValidation.set(valId, {
    status: "VALID",
    tranId,
    valId,
    amount: poishaToTakaString(amountPoisha),
    currency: "BDT",
    bankTranId: "BANKTRAN123",
    cardBrand: "VISA",
    riskLevel: "0",
    raw: {},
    ...over,
  });
}

let server: Server;
let baseUrl = "";
const testEmails: string[] = [];
const created = {
  categoryIds: [] as string[],
  storeIds: [] as string[],
  productIds: [] as string[],
  couponIds: [] as string[],
};
const orderIds: string[] = [];
const paymentTranIds: string[] = [];

let adminCookie = "";
let managerCookie = "";
const custCookie: Record<string, string> = {};
const custId: Record<string, string> = {};
const custEmail: Record<string, string> = {};
let catId = "";
let storeId = "";
const P: Record<string, { id: string }> = {};
let couponCode = "";

const ADDRESS = { name: "Test User", phone: "01712345678", street: "Road 1, House 2", city: "Dhaka", postalCode: "1205" };
let keySeq = 0;
const idem = () => `p4-${suffix}-${++keySeq}`;

async function productStock(id: string) {
  const Product = await getProductModel();
  const p = await Product.findById(id).lean();
  return { stock: p!.stockQty, reserved: p!.reservedQty, available: p!.stockQty - p!.reservedQty };
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  async function signUp(label: string) {
    const email = emailFor(label);
    testEmails.push(email);
    const r = await req("POST", "/api/auth/sign-up/email", { body: { email, password: PASSWORD, name: `P4 ${label}` } });
    assert.ok(r.res.status >= 200 && r.res.status < 300, `signup ${label} ${r.res.status}`);
    return { email, cookie: r.cookie, userId: String(r.json.user.id) };
  }
  async function signIn(email: string) {
    const r = await req("POST", "/api/auth/sign-in/email", { body: { email, password: PASSWORD } });
    assert.equal(r.res.status, 200);
    return r.cookie;
  }

  const admin = await signUp("admin");
  await assignUserRole(admin.userId, "admin", null);
  adminCookie = await signIn(admin.email);

  const mgr = await signUp("mgr");
  await assignUserRole(mgr.userId, "store_manager", null);
  // store binding set below via admin store PATCH (managerId)

  for (const label of ["a", "b", "c", "d", "e", "f", "g"]) {
    const c = await signUp(`cust-${label}`);
    custCookie[label] = c.cookie;
    custId[label] = c.userId;
    custEmail[label] = c.email;
  }

  const cat = await req("POST", "/api/v1/admin/categories", { cookie: adminCookie, body: { name: uniq("Grocery") } });
  assert.equal(cat.res.status, 201);
  catId = cat.json.data.id;
  created.categoryIds.push(catId);

  const s = await req("POST", "/api/v1/admin/stores", { cookie: adminCookie, body: { name: uniq("P4 Store") } });
  assert.equal(s.res.status, 201);
  storeId = s.json.data.id;
  created.storeIds.push(storeId);
  const sp = await req("PATCH", `/api/v1/admin/stores/${storeId}`, {
    cookie: adminCookie,
    body: { status: "verified", managerId: mgr.userId },
  });
  assert.equal(sp.res.status, 200, JSON.stringify(sp.json));
  managerCookie = await signIn(mgr.email);

  async function product(label: string, body: Record<string, unknown>) {
    const r = await req("POST", "/api/v1/store-manager/products", { cookie: managerCookie, body: { categoryId: catId, ...body } });
    assert.equal(r.res.status, 201, `${label}: ${JSON.stringify(r.json)}`);
    created.productIds.push(r.json.data.id);
    P[label] = { id: r.json.data.id };
    return P[label]!;
  }
   await product("p1", { name: uniq("Tomato"), unit: "1kg", pricePoisha: 10000, stockQty: 100, status: "active" });
  await product("pRace", { name: uniq("Racer"), unit: "pc", pricePoisha: 1000, stockQty: 3, status: "active" });
  await product("pRoll", { name: uniq("Rollbacky"), unit: "pc", pricePoisha: 5000, stockQty: 5, status: "active" });
  await product("pOut", { name: uniq("SoldOut"), unit: "pc", pricePoisha: 1000, stockQty: 0, status: "active" });

  const code = uniq("P4FIX100").replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 30);
  const cpn = await req("POST", "/api/v1/admin/coupons", {
    cookie: adminCookie,
    body: { code, type: "fixed", valuePoisha: 100, perUserLimit: 1, usageLimit: 50 },
  });
  assert.equal(cpn.res.status, 201, JSON.stringify(cpn.json));
  created.couponIds.push(cpn.json.data.id);
  couponCode = cpn.json.data.code;
});

function cookieFrom(res: Response): string {
  const set = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return set.map((c) => c.split(";")[0]).join("; ");
}

async function req(method: string, path: string, opts: { cookie?: string; body?: unknown; rawForm?: string } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(opts.rawForm ? { "content-type": "application/x-www-form-urlencoded" } : { "content-type": "application/json" }),
      origin: ORIGIN,
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
    },
    body: opts.rawForm ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
    redirect: "manual",
  });
  const text = await res.text();
  let json: Record<string, any> = {};
  try { json = JSON.parse(text); } catch { /* redirects/empty */ }
  return { res, json, text, cookie: cookieFrom(res) };
}

async function cleanupEmail(email: string) {
  const db = getDb();
  const user = await db.collection("user").findOne({ email });
  if (!user) return;
  const ids: Array<ObjectId | string> = [user._id as ObjectId, String(user._id)];
  await db.collection("session").deleteMany({ userId: { $in: ids } } as never);
  await db.collection("account").deleteMany({ userId: { $in: ids } } as never);
  await db.collection("verification").deleteMany({ identifier: email } as never);
  await db.collection("user").deleteOne({ _id: user._id } as never);
}

const A = () => custCookie.a!;

async function checkout(userKey: string, over: Record<string, unknown> = {}) {
  const r = await req("POST", "/api/v1/orders", {
    cookie: custCookie[userKey]!,
    body: { address: ADDRESS, deliveryMethod: "standard", paymentMethod: "cod", idempotencyKey: idem(), ...over },
  });
  if (r.res.status === 201 || r.res.status === 200) {
    orderIds.push(r.json.data.id);
    assert.match(r.json.data.publicOrderNo, /^#FF-\d+$/);
  }
  return r;
}

async function addToCart(userKey: string, productId: string, qty: number) {
  const r = await req("POST", "/api/v1/cart/items", { cookie: custCookie[userKey]!, body: { productId, quantity: qty } });
  assert.equal(r.res.status, 201, JSON.stringify(r.json));
  return r;
}

async function createCustomer(label: string) {
  const email = emailFor(label);
  testEmails.push(email);
  const signup = await req("POST", "/api/auth/sign-up/email", {
    body: { email, password: PASSWORD, name: `P4 ${label}` },
  });
  assert.ok(signup.res.status >= 200 && signup.res.status < 300, `signup ${label}: ${signup.res.status}`);
  const userId = String(signup.json.user.id);
  const signin = await req("POST", "/api/auth/sign-in/email", { body: { email, password: PASSWORD } });
  assert.equal(signin.res.status, 200);
  custCookie[label] = signin.cookie;
  custId[label] = userId;
  custEmail[label] = email;
}

describe("checkout validation & COD lifecycle", () => {
  it("successful COD checkout: server totals, stock committed, cart cleared", async () => {
    await addToCart("a", P.p1!.id, 2);
    const before = await productStock(P.p1!.id);
    const r = await checkout("a");
    assert.equal(r.res.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.data.status, "confirmed");
    assert.equal(r.json.data.paymentStatus, "unpaid");
    assert.equal(r.json.data.totals.subtotalPoisha, 20000);
    assert.equal(r.json.data.totals.discountPoisha, 0);
    assert.equal(r.json.data.totals.totalPoisha, 20000);
    assert.equal(r.json.data.items[0].pricePoisha, 10000);
    const after = await productStock(P.p1!.id);
    assert.equal(after.stock, before.stock - 2);
    assert.equal(after.reserved, before.reserved);
    const cart = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.deepEqual(cart.json.data.lines, []);
  });

  it("placed order appears in the owner's My Orders list (and not another customer's)", async () => {
    const mine = await req("GET", "/api/v1/orders?page=1&limit=100", { cookie: A() });
    assert.equal(mine.res.status, 200, JSON.stringify(mine.json));
    const mineOrders = mine.json.data as Array<{ publicOrderNo: string; status: string }>;
    assert.ok(mineOrders.length >= 1, "owner list should contain the placed order");
    assert.ok(mineOrders.some((o) => o.status === "confirmed"));
    const other = await req("GET", "/api/v1/orders?page=1&limit=100", { cookie: custCookie.b! });
    assert.equal(other.res.status, 200, JSON.stringify(other.json));
    const otherNos = (other.json.data as Array<{ publicOrderNo: string }>).map((o) => o.publicOrderNo);
    for (const o of mineOrders) assert.ok(!otherNos.includes(o.publicOrderNo), "cross-customer leak");
  });

  it("tampered totals / bad phone / missing idempotency → 400, no order created", async () => {
    const Order = await getOrderModel();
    const countBefore = await Order.countDocuments({ userId: custId.a });
    const tamper = await checkout("a", { totalPoisha: 1 });
    assert.equal(tamper.res.status, 400);
    const badPhone = await checkout("a", { address: { ...ADDRESS, phone: "123" } });
    assert.equal(badPhone.res.status, 400);
    const noKey = await req("POST", "/api/v1/orders", { cookie: A(), body: { address: ADDRESS, paymentMethod: "cod" } });
    assert.equal(noKey.res.status, 400);
    assert.equal(await Order.countDocuments({ userId: custId.a }), countBefore);
  });

  it("empty cart → 400; unavailable/out-of-stock lines → 409 with nothing reserved", async () => {
    assert.equal((await checkout("b")).res.status, 400);
    // pOut cannot be added (409 at cart); force an unavailable line by adding
    // then drafting the product via the manager API.
    await addToCart("b", P.pRoll!.id, 1);
    const draft = await req("PATCH", `/api/v1/store-manager/products/${P.pRoll!.id}`, { cookie: managerCookie, body: { status: "draft" } });
    assert.equal(draft.res.status, 200, JSON.stringify(draft.json));
    const before = await productStock(P.pRoll!.id);
    const r = await checkout("b");
    assert.equal(r.res.status, 409, JSON.stringify(r.json));
    const after = await productStock(P.pRoll!.id);
    assert.deepEqual(after, before);
    const cart = await req("GET", "/api/v1/cart", { cookie: custCookie.b! });
    assert.equal(cart.json.data.lines.length, 1, "failed checkout must not clear the cart");
    const back = await req("PATCH", `/api/v1/store-manager/products/${P.pRoll!.id}`, { cookie: managerCookie, body: { status: "active" } });
    assert.equal(back.res.status, 200);
  });

  it("price manipulation at checkout is impossible: body prices rejected, server re-prices", async () => {
    await addToCart("c", P.p1!.id, 1);
    // Raise the DB price after carting; the order must snapshot the NEW price.
    const Product = await getProductModel();
    await Product.updateOne({ _id: P.p1!.id }, { $set: { pricePoisha: 12000 } });
    const r = await checkout("c");
    assert.equal(r.res.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.data.totals.subtotalPoisha, 12000);
    assert.equal(r.json.data.items[0].pricePoisha, 12000);
    await Product.updateOne({ _id: P.p1!.id }, { $set: { pricePoisha: 10000 } });
  });

  it("auth gates: anon 401, manager 403, cross-customer order access 404", async () => {
    assert.equal((await req("POST", "/api/v1/orders", { body: { address: ADDRESS, paymentMethod: "cod", idempotencyKey: idem() } })).res.status, 401);
    assert.equal((await req("GET", "/api/v1/orders", { cookie: managerCookie })).res.status, 403);
    const mine = await checkout("a", {}).catch(() => null);
    // 'a' cart is empty now; use c's order from previous test instead:
    const Order = await getOrderModel();
    const cOrder = await Order.findOne({ userId: custId.c }).lean();
    assert.ok(cOrder);
    const foreign = await req("GET", `/api/v1/orders/${cOrder!._id}`, { cookie: A() });
    assert.equal(foreign.res.status, 404);
    const foreignCancel = await req("POST", `/api/v1/orders/${cOrder!._id}/cancel`, { cookie: A() });
    assert.equal(foreignCancel.res.status, 404);
    const own = await req("GET", `/api/v1/orders/${encodeURIComponent(cOrder!.publicOrderNo)}`, { cookie: custCookie.c! });
    assert.equal(own.res.status, 200);
    assert.equal(own.json.data.id, String(cOrder!._id));
    const list = await req("GET", "/api/v1/orders?status=confirmed", { cookie: custCookie.c! });
    assert.equal(list.res.status, 200);
    assert.ok(list.json.data.length >= 1);
    assert.ok(list.json.meta.total >= 1);
    void mine;
  });
});

describe("idempotency + coupon consistency + rollback", () => {
  it("duplicate idempotencyKey returns the same order once (stock/coupon consumed once)", async () => {
    await addToCart("d", P.p1!.id, 1);
    await req("POST", "/api/v1/cart/coupon", { cookie: custCookie.d!, body: { code: couponCode } });
    const key = idem();
    const first = await checkout("d", { paymentMethod: "sslcommerz", idempotencyKey: key });
    assert.equal(first.res.status, 201, JSON.stringify(first.json));
    assert.equal(first.json.data.totals.discountPoisha, 100);
    assert.equal(first.json.data.status, "pending_payment");
    const reservedAfterFirst = await productStock(P.p1!.id);
    const second = await checkout("d", { paymentMethod: "sslcommerz", idempotencyKey: key });
    assert.equal(second.res.status, 200, JSON.stringify(second.json));
    assert.equal(second.json.data.id, first.json.data.id);
    assert.deepEqual(await productStock(P.p1!.id), reservedAfterFirst);
    const Redemption = await getCouponRedemptionModel();
    assert.equal(await Redemption.countDocuments({ orderId: first.json.data.id }), 1);
    const Coupon = await getCouponModel();
    const cp = await Coupon.findOne({ code: couponCode }).lean();
    assert.equal(cp!.usedCount, 1);
  });

  it("cancelling an unpaid SSL order releases stock + coupon exactly once", async () => {
    const Order = await getOrderModel();
    const order = await Order.findOne({ userId: custId.d }).sort({ createdAt: -1 }).lean();
    assert.ok(order);
    const reservedBefore = await productStock(P.p1!.id);
    const r = await req("POST", `/api/v1/orders/${order!._id}/cancel`, { cookie: custCookie.d! });
    assert.equal(r.res.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.data.status, "cancelled");
    const after = await productStock(P.p1!.id);
    assert.equal(after.reserved, reservedBefore.reserved - 1);
    assert.equal(after.stock, reservedBefore.stock);
    const Redemption = await getCouponRedemptionModel();
    assert.equal(await Redemption.countDocuments({ orderId: order!._id }), 0);
    const Coupon = await getCouponModel();
    assert.equal((await Coupon.findOne({ code: couponCode }).lean())!.usedCount, 0);
    // Second cancel → 409 (no double release).
    assert.equal((await req("POST", `/api/v1/orders/${order!._id}/cancel`, { cookie: custCookie.d! })).res.status, 409);
    assert.deepEqual(await productStock(P.p1!.id), after);
  });

  it("rollback: coupon invalidated between apply and checkout aborts everything", async () => {
    await addToCart("e", P.pRoll!.id, 1);
    await req("POST", "/api/v1/cart/coupon", { cookie: custCookie.e!, body: { code: couponCode } });
    const Coupon = await getCouponModel();
    await Coupon.updateOne({ code: couponCode }, { $set: { endsAt: new Date("2020-01-01T00:00:00.000Z") } });
    const Order = await getOrderModel();
    const ordersBefore = await Order.countDocuments({ userId: custId.e });
    const stockBefore = await productStock(P.pRoll!.id);
    const r = await checkout("e", { paymentMethod: "sslcommerz" });
    assert.ok(r.res.status === 400 || r.res.status === 409, `expected rejection, got ${r.res.status}`);
    assert.equal(await Order.countDocuments({ userId: custId.e }), ordersBefore);
    assert.deepEqual(await productStock(P.pRoll!.id), stockBefore);
    const cart = await req("GET", "/api/v1/cart", { cookie: custCookie.e! });
    assert.equal(cart.json.data.lines.length, 1);
    await Coupon.updateOne({ code: couponCode }, { $set: { endsAt: null } });
    await req("DELETE", "/api/v1/cart", { cookie: custCookie.e! });
  });

  it("COD cancel restocks committed stock", async () => {
    await addToCart("e", P.p1!.id, 1);
    const r = await checkout("e");
    assert.equal(r.res.status, 201, JSON.stringify(r.json));
    const afterOrder = await productStock(P.p1!.id);
    const cancel = await req("POST", `/api/v1/orders/${r.json.data.id}/cancel`, { cookie: custCookie.e! });
    assert.equal(cancel.res.status, 200, JSON.stringify(cancel.json));
    const afterCancel = await productStock(P.p1!.id);
    assert.equal(afterCancel.stock, afterOrder.stock + 1);
    assert.equal(afterCancel.reserved, afterOrder.reserved);
  });
});

describe("concurrent stock reservation (no oversell)", () => {
  it("6 parallel checkouts vs stock 3: exactly 3 succeed, reserved == 3", async () => {
    const users = ["a", "b", "c", "d", "e", "f"];
    for (const u of users) await addToCart(u, P.pRace!.id, 1);
    const results = await Promise.all(users.map((u) => checkout(u, { paymentMethod: "sslcommerz" })));
    const ok = results.filter((r) => r.res.status === 201);
    const rejected = results.filter((r) => r.res.status === 409);
    assert.equal(ok.length, 3, JSON.stringify(results.map((r) => r.res.status)));
    assert.equal(rejected.length, 3, JSON.stringify(results.map((r) => r.res.status)));
    const stock = await productStock(P.pRace!.id);
    assert.equal(stock.reserved, 3);
    assert.equal(stock.available, 0);
    assert.equal(stock.stock, 3);
  });
});

describe("SSLCommerz payments (fake gateway)", () => {
  async function sslOrder(userKey: string) {
    await req("DELETE", "/api/v1/cart", { cookie: custCookie[userKey]! });
    await addToCart(userKey, P.p1!.id, 1);
    const r = await checkout(userKey, { paymentMethod: "sslcommerz" });
    assert.equal(r.res.status, 201, JSON.stringify(r.json));
    return r.json.data as { id: string; publicOrderNo: string; totals: { totalPoisha: number } };
  }

  let fOrderId = "";
  let fTranId = "";

  it("initiate creates a tran-bound session; re-initiate resumes the same tran", async () => {
    const order = await sslOrder("f");
    fOrderId = order.id;
    const s1 = await initiatePayment(custId.f!, order.id, fakeGateway, { name: "F", email: custEmail.f! });
    fTranId = s1.tranId;
    paymentTranIds.push(s1.tranId);
    assert.match(s1.gatewayUrl, /sandbox\.example\.test/);
    assert.equal(s1.amountPoisha, 10000);
    const s2 = await initiatePayment(custId.f!, order.id, fakeGateway, { name: "F", email: custEmail.f! });
    assert.equal(s2.tranId, s1.tranId);
    assert.equal(s2.reused, true);
    const Payment = await getPaymentModel();
    assert.equal(await Payment.countDocuments({ orderId: order.id }), 1);
  });

  it("parallel payment initiation reuses at most one active gateway attempt", async () => {
    const order = await sslOrder("d");
    const results = await Promise.allSettled([
      initiatePayment(custId.d!, order.id, fakeGateway, { name: "D", email: custEmail.d! }),
      initiatePayment(custId.d!, order.id, fakeGateway, { name: "D", email: custEmail.d! }),
    ]);
    assert.ok(results.some((result) => result.status === "fulfilled"));
    const fulfilled = results.filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof initiatePayment>>> => result.status === "fulfilled");
    assert.equal(new Set(fulfilled.map((result) => result.value.tranId)).size, 1);
    const Payment = await getPaymentModel();
    assert.equal(await Payment.countDocuments({ orderId: order.id }), 1);
  });

  it("payment status and information APIs are customer-owned and omit provider secrets", async () => {
    const status = await req("GET", `/api/v1/payments/orders/${fOrderId}/status`, { cookie: custCookie.f! });
    assert.equal(status.res.status, 200);
    assert.equal(status.json.data.paymentStatus, "unpaid");
    assert.equal(status.json.data.latestAttempt.tranId, fTranId);
    const info = await req("GET", `/api/v1/payments/orders/${fOrderId}`, { cookie: custCookie.f! });
    assert.equal(info.res.status, 200);
    assert.equal(info.json.data.attempts.length, 1);
    assert.equal("gatewayUrl" in info.json.data.attempts[0], false);
    assert.equal("valId" in info.json.data.attempts[0], false);
    assert.equal((await req("GET", `/api/v1/payments/orders/${fOrderId}/status`)).res.status, 401);
    assert.equal((await req("GET", `/api/v1/payments/orders/${fOrderId}`, { cookie: custCookie.c! })).res.status, 404);
  });

  it("browser return changes nothing (302 only, order still pending_payment)", async () => {
    const form = new URLSearchParams({ tran_id: fTranId, status: "VALID", val_id: "val-return-1" }).toString();
    const r = await req("POST", "/api/v1/payments/return", { rawForm: form });
    assert.equal(r.res.status, 302);
    assert.match(r.res.headers.get("location") ?? "", /\/order-confirmation\?orderId=%23FF-/);
    const after = await (await getOrderModel()).findById(fOrderId).lean();
    assert.equal(after!.status, "pending_payment");
    assert.equal(after!.paymentStatus, "unpaid");
  });

  it("valid IPN (signature + validation API) marks paid and commits stock exactly once; duplicate is a no-op", async () => {
    const Order = await getOrderModel();
    const order = await Order.findById(fOrderId).lean();
    const Payment = await getPaymentModel();
    const payment = await Payment.findOne({ orderId: order!._id, tranId: fTranId }).lean();
    assert.ok(payment, "initiated payment must exist for the tracked order");
    const valId = `val-${suffix}-ok`;
    registerValidation(valId, payment!.tranId, payment!.amountPoisha);
    const stockBefore = await productStock(P.p1!.id);
    const payload = validIpn({ tranId: payment!.tranId, valId, amountPoisha: payment!.amountPoisha });
    const first = await processIpn(payload, fakeGateway);
    assert.equal(first.outcome, "paid");
    const afterFirst = await productStock(P.p1!.id);
    assert.equal(afterFirst.stock, stockBefore.stock - 1);
    assert.equal(afterFirst.reserved, stockBefore.reserved - 1);
    const settled = await Order.findById(order!._id).lean();
    assert.equal(settled!.status, "confirmed");
    assert.equal(settled!.paymentStatus, "paid");
    assert.ok(settled!.fulfilmentGroups.every((group) => group.status === "confirmed"));
    const dup = await processIpn(payload, fakeGateway);
    assert.equal(dup.outcome, "duplicate_paid");
    const duplicateSuccessReturn = await processBrowserCallback("success", payload, fakeGateway);
    assert.equal(duplicateSuccessReturn.publicOrderNo, order!.publicOrderNo);
    assert.equal(duplicateSuccessReturn.outcome, "duplicate_paid");
    assert.deepEqual(await productStock(P.p1!.id), afterFirst);
    // Paid orders cannot be customer-cancelled.
    const cancel = await req("POST", `/api/v1/orders/${order!._id}/cancel`, { cookie: custCookie.f! });
    assert.equal(cancel.res.status, 409);
  });

  it("amount mismatch at validation → rejected, no state change; correct IPN then succeeds", async () => {
    const order = await sslOrder("g");
    const init = await initiatePayment(custId.g!, order.id, fakeGateway, { name: "G", email: custEmail.g! });
    paymentTranIds.push(init.tranId);
    const badVal = `val-${suffix}-bad`;
    registerValidation(badVal, init.tranId, 1); // gateway says 0.01 BDT
    await assert.rejects(() => processIpn(validIpn({ tranId: init.tranId, valId: badVal, amountPoisha: order.totals.totalPoisha }), fakeGateway));
    const badCurrency = `val-${suffix}-currency`;
    registerValidation(badCurrency, init.tranId, order.totals.totalPoisha, { currency: "USD" });
    await assert.rejects(() => processIpn(validIpn({ tranId: init.tranId, valId: badCurrency, amountPoisha: order.totals.totalPoisha }), fakeGateway));
    const Order = await getOrderModel();
    const still = await Order.findById(order.id).lean();
    assert.equal(still!.status, "pending_payment");
    assert.equal(still!.paymentStatus, "unpaid");
    const goodVal = `val-${suffix}-good`;
    registerValidation(goodVal, init.tranId, order.totals.totalPoisha);
    const res = await processIpn(validIpn({ tranId: init.tranId, valId: goodVal, amountPoisha: order.totals.totalPoisha }), fakeGateway);
    assert.equal(res.outcome, "paid");
  });

  it("verified success browser return can settle, while an unsigned failure return cannot mutate state", async () => {
    const order = await sslOrder("c");
    const init = await initiatePayment(custId.c!, order.id, fakeGateway, { name: "C", email: custEmail.c! });
    paymentTranIds.push(init.tranId);
    const valId = `val-${suffix}-browser-success`;
    registerValidation(valId, init.tranId, init.amountPoisha);
    const payload = validIpn({ tranId: init.tranId, valId, amountPoisha: init.amountPoisha });
    const stockBefore = await productStock(P.p1!.id);
    const result = await processBrowserCallback("success", payload, fakeGateway);
    assert.equal(result.outcome, "paid");
    assert.equal(result.publicOrderNo, order.publicOrderNo);
    const duplicate = await processBrowserCallback("success", payload, fakeGateway);
    assert.equal(duplicate.outcome, "duplicate_paid");
    const stockAfter = await productStock(P.p1!.id);
    assert.equal(stockAfter.stock, stockBefore.stock - 1);
    assert.equal(stockAfter.reserved, stockBefore.reserved - 1);

    const unpaidOrder = await sslOrder("e");
    const pending = await initiatePayment(custId.e!, unpaidOrder.id, fakeGateway, { name: "E", email: custEmail.e! });
    paymentTranIds.push(pending.tranId);
    const unsignedCancel = await processBrowserCallback("cancel", {
      tran_id: pending.tranId,
      status: "CANCELLED",
      amount: poishaToTakaString(pending.amountPoisha),
      currency: "BDT",
    }, fakeGateway);
    assert.equal(unsignedCancel.outcome, undefined);
    const stillInitiated = await (await getPaymentModel()).findOne({ tranId: pending.tranId }).lean();
    assert.equal(stillInitiated!.status, "initiated");
  });

  it("signed notification with wrong amount/currency or unknown transaction never changes state", async () => {
    const order = await sslOrder("g");
    const init = await initiatePayment(custId.g!, order.id, fakeGateway, { name: "G", email: custEmail.g! });
    paymentTranIds.push(init.tranId);
    const wrongAmount = resignPayload(
      validIpn({ tranId: init.tranId, valId: "unused", amountPoisha: init.amountPoisha }),
      { amount: "1.00" },
    );
    await assert.rejects(() => processIpn(wrongAmount, fakeGateway));
    const wrongCurrency = resignPayload(
      validIpn({ tranId: init.tranId, valId: "unused", amountPoisha: init.amountPoisha }),
      { currency: "USD" },
    );
    await assert.rejects(() => processIpn(wrongCurrency, fakeGateway));
    const unknownTran = resignPayload(
      validIpn({ tranId: init.tranId, valId: "unused", amountPoisha: init.amountPoisha }),
      { tran_id: "FF_UNKNOWN_TRANSACTION" },
    );
    await assert.rejects(() => processIpn(unknownTran, fakeGateway));
    const unchanged = await (await getOrderModel()).findById(order.id).lean();
    assert.equal(unchanged!.paymentStatus, "unpaid");
    assert.equal(unchanged!.status, "pending_payment");
  });

  it("cancelled attempt remains unpaid and retry creates a distinct tran id", async () => {
    const order = await sslOrder("e");
    const first = await initiatePayment(custId.e!, order.id, fakeGateway, { name: "E", email: custEmail.e! });
    paymentTranIds.push(first.tranId);
    const cancelPayload = validIpn({
      tranId: first.tranId,
      valId: "val-cancel",
      amountPoisha: first.amountPoisha,
      status: "CANCELLED",
    });
    const cancelled = await processIpn(cancelPayload, fakeGateway);
    assert.equal(cancelled.outcome, "attempt_cancelled");
    const afterCancel = await (await getOrderModel()).findById(order.id).lean();
    assert.equal(afterCancel!.paymentStatus, "unpaid");
    assert.equal(afterCancel!.status, "pending_payment");
    const second = await initiatePayment(custId.e!, order.id, fakeGateway, { name: "E", email: custEmail.e! });
    paymentTranIds.push(second.tranId);
    assert.notEqual(second.tranId, first.tranId);
    assert.equal((await processIpn(cancelPayload, fakeGateway)).outcome, "duplicate_terminal");
  });

  it("concurrent duplicate IPN settles one order and commits inventory once", async () => {
    const order = await sslOrder("b");
    const init = await initiatePayment(custId.b!, order.id, fakeGateway, { name: "B", email: custEmail.b! });
    paymentTranIds.push(init.tranId);
    const valId = `val-${suffix}-concurrent`;
    registerValidation(valId, init.tranId, init.amountPoisha);
    const payload = validIpn({ tranId: init.tranId, valId, amountPoisha: init.amountPoisha });
    const stockBefore = await productStock(P.p1!.id);
    const results = await Promise.all([
      processIpn(payload, fakeGateway),
      processIpn(payload, fakeGateway),
    ]);
    assert.equal(results.filter((result) => result.outcome === "paid").length, 1);
    assert.ok(results.some((result) => result.outcome === "duplicate_paid"));
    const stockAfter = await productStock(P.p1!.id);
    assert.equal(stockAfter.stock, stockBefore.stock - 1);
    assert.equal(stockAfter.reserved, stockBefore.reserved - 1);
  });

  it("failed IPN keeps order retryable; retry uses a NEW tran and can succeed", async () => {
    const order = await sslOrder("a");
    const first = await initiatePayment(custId.a!, order.id, fakeGateway, { name: "A", email: custEmail.a! });
    paymentTranIds.push(first.tranId);
    const stockBefore = await productStock(P.p1!.id);
    const failed = await processIpn(
      validIpn({ tranId: first.tranId, valId: "val-fail-1", amountPoisha: first.amountPoisha, status: "FAILED" }),
      fakeGateway,
    );
    assert.equal(failed.outcome, "attempt_failed");
    assert.deepEqual(await productStock(P.p1!.id), stockBefore, "reservation stays for retry");
    const retry = await initiatePayment(custId.a!, order.id, fakeGateway, { name: "A", email: custEmail.a! });
    paymentTranIds.push(retry.tranId);
    assert.notEqual(retry.tranId, first.tranId);
    assert.equal(retry.reused, false);
    const valId = `val-${suffix}-retry`;
    registerValidation(valId, retry.tranId, retry.amountPoisha);
    const paid = await processIpn(validIpn({ tranId: retry.tranId, valId, amountPoisha: retry.amountPoisha }), fakeGateway);
    assert.equal(paid.outcome, "paid");
    const after = await productStock(P.p1!.id);
    assert.equal(after.stock, stockBefore.stock - 1);
    assert.equal(after.reserved, stockBefore.reserved - 1);
  });

  it("HTTP IPN with invalid signature is rejected (400 or 500 when gateway unconfigured) with no state change", async () => {
    const Payment = await getPaymentModel();
    const anyPayment = await Payment.findOne({ tranId: paymentTranIds[0] }).lean();
    assert.ok(anyPayment);
    const form = new URLSearchParams({ tran_id: anyPayment!.tranId, status: "VALID", val_id: "x", amount: "1.00", verify_sign: "deadbeef", verify_key: "tran_id,status" }).toString();
    const r = await req("POST", "/api/v1/payments/ipn", { rawForm: form });
    assert.ok([400, 500].includes(r.res.status), `expected 400/500 got ${r.res.status}`);
    const after = await Payment.findOne({ tranId: anyPayment!.tranId }).lean();
    assert.equal(after!.status, anyPayment!.status);
  });

  it("initiate guards: anon 401; non-SSL order rejected before any gateway call", async () => {
    const Order = await getOrderModel();
    const cod = await Order.findOne({ userId: custId.c, paymentMethod: "cod" }).lean();
    assert.ok(cod);
    assert.equal((await req("POST", "/api/v1/payments/initiate", { body: { orderId: String(cod!._id) } })).res.status, 401);
    const r = await req("POST", "/api/v1/payments/initiate", { cookie: custCookie.c!, body: { orderId: String(cod!._id) } });
    // 409 when gateway configured (non-SSL order), 500 when SSL env is unset
    // (local .env ships empty SSL credentials) — either way no gateway call.
    assert.ok([409, 500].includes(r.res.status), `got ${r.res.status}`);
    // Foreign order → 404 at the service layer (fake gateway = configured).
    await assert.rejects(
      () => initiatePayment(custId.c!, "000000000000000000000000", fakeGateway, { name: "C", email: custEmail.c! }),
      /not found/i,
    );
    // Another customer's real order is likewise invisible to c.
    const fOrder = await Order.findOne({ userId: custId.f }).lean();
    if (fOrder) {
      await assert.rejects(
        () => initiatePayment(custId.c!, String(fOrder._id), fakeGateway, { name: "C", email: custEmail.c! }),
        /not found/i,
      );
    }
  });

  it("missing gateway credentials fail closed without creating a payment attempt", async () => {
    const order = await sslOrder("a");
    const unconfigured: SslCommerzClient = {
      isConfigured: () => false,
      async initiateSession() { throw new Error("must not call gateway"); },
      async validateTransaction(): Promise<ValidationResult> { throw new Error("must not call gateway"); },
      verifyIpnSignature: () => false,
    };
    const Payment = await getPaymentModel();
    const countBefore = await Payment.countDocuments({ orderId: order.id });
    await assert.rejects(
      () => initiatePayment(custId.a!, order.id, unconfigured, { name: "A", email: custEmail.a! }),
      /not configured/i,
    );
    assert.equal(await Payment.countDocuments({ orderId: order.id }), countBefore);
    const unchanged = await (await getOrderModel()).findById(order.id).lean();
    assert.equal(unchanged!.paymentStatus, "unpaid");
    assert.equal(unchanged!.status, "pending_payment");
  });
});

describe("allowlisted SSLCommerz sandbox demo checkout isolation", () => {
  const TOMATO_DEMO_ID = "demo-product-fresh-tomatoes-1-kg";

  it("prices and settles demo-only checkout without creating products or changing genuine stock", async () => {
    assert.equal(env.SSLCOMMERZ_SANDBOX, "true", "tests must remain in sandbox mode");
    await createCustomer("sample-only");
    const Product = await getProductModel();
    const productCountBefore = await Product.countDocuments({});
    const genuineStockBefore = await productStock(P.p1!.id);

    const unknown = await checkout("sample-only", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: "demo-product-not-allowlisted", quantity: 1 }],
    });
    assert.equal(unknown.res.status, 400);
    const cod = await checkout("sample-only", {
      paymentMethod: "cod",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 1 }],
    });
    assert.equal(cod.res.status, 400);
    const overLimit = await checkout("sample-only", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 37 }],
    });
    assert.equal(overLimit.res.status, 409);

    const key = idem();
    const createdOrder = await checkout("sample-only", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 2 }],
      idempotencyKey: key,
    });
    assert.equal(createdOrder.res.status, 201, JSON.stringify(createdOrder.json));
    const order = createdOrder.json.data;
    assert.equal(order.totals.subtotalPoisha, 20_000);
    assert.equal(order.items[0].pricePoisha, 10_000);
    assert.equal(order.items[0].isTestData, true);
    assert.equal(order.demoCheckout, true);
    assert.equal(order.isTestData, true);
    assert.equal(order.genuineSubtotalPoisha, 0);
    assert.equal(order.genuineTotalPoisha, 0);
    assert.equal(order.seedBatchId, `demo-checkout-${order.id}`);

    const duplicate = await checkout("sample-only", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 2 }],
      idempotencyKey: key,
    });
    assert.equal(duplicate.res.status, 200);
    assert.equal(duplicate.json.data.id, order.id);

    const storedOrder = await (await getOrderModel()).findById(order.id).lean();
    assert.ok(storedOrder);
    assert.equal(await Product.countDocuments({ _id: storedOrder!.items[0]!.productId }), 0);
    assert.equal(await Product.countDocuments({}), productCountBefore);
    assert.deepEqual(await productStock(P.p1!.id), genuineStockBefore);

    const own = await req("GET", `/api/v1/orders/${encodeURIComponent(order.publicOrderNo)}`, {
      cookie: custCookie["sample-only"]!,
    });
    assert.equal(own.res.status, 200);
    assert.equal(own.json.data.id, order.id);
    assert.equal((await req("GET", `/api/v1/orders/${order.id}`, { cookie: A() })).res.status, 404);

    const initiation = await initiatePayment(
      custId["sample-only"]!,
      order.id,
      fakeGateway,
      { name: "Sample Only", email: custEmail["sample-only"]! },
    );
    paymentTranIds.push(initiation.tranId);
    const Payment = await getPaymentModel();
    const payment = await Payment.findOne({ tranId: initiation.tranId }).lean();
    assert.ok(payment);
    assert.equal(payment!.amountPoisha, 20_000);
    assert.equal(payment!.isTestData, true);
    assert.equal(payment!.demoCheckout, true);
    assert.equal(payment!.seedBatchId, order.seedBatchId);
    const status = await req("GET", `/api/v1/payments/orders/${order.id}/status`, {
      cookie: custCookie["sample-only"]!,
    });
    assert.equal(status.res.status, 200);
    assert.equal(status.json.data.latestAttempt.tranId, initiation.tranId);
    const paymentInfo = await req("GET", `/api/v1/payments/orders/${order.id}`, {
      cookie: custCookie["sample-only"]!,
    });
    assert.equal(paymentInfo.res.status, 200);
    assert.equal(paymentInfo.json.data.attempts.length, 1);
    assert.equal((await req("GET", `/api/v1/payments/orders/${order.id}/status`, { cookie: A() })).res.status, 404);
    const valId = `val-${suffix}-demo-only`;
    registerValidation(valId, initiation.tranId, initiation.amountPoisha);
    const successPayload = validIpn({ tranId: initiation.tranId, valId, amountPoisha: initiation.amountPoisha });
    const result = await processIpn(
      successPayload,
      fakeGateway,
    );
    assert.equal(result.outcome, "paid");
    assert.equal((await processIpn(successPayload, fakeGateway)).outcome, "duplicate_paid");
    assert.deepEqual(await productStock(P.p1!.id), genuineStockBefore);
  });

  it("cancels and expires demo-only orders without changing genuine inventory", async () => {
    await createCustomer("sample-lifecycle");
    const stockBefore = await productStock(P.p1!.id);
    const cancelOrder = await checkout("sample-lifecycle", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 1 }],
    });
    assert.equal(cancelOrder.res.status, 201, JSON.stringify(cancelOrder.json));
    const cancelled = await req(
      "POST",
      `/api/v1/orders/${cancelOrder.json.data.id}/cancel`,
      { cookie: custCookie["sample-lifecycle"]! },
    );
    assert.equal(cancelled.res.status, 200, JSON.stringify(cancelled.json));
    assert.equal(cancelled.json.data.status, "cancelled");
    assert.deepEqual(await productStock(P.p1!.id), stockBefore);

    const expiring = await checkout("sample-lifecycle", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 1 }],
    });
    assert.equal(expiring.res.status, 201, JSON.stringify(expiring.json));
    const orderId = expiring.json.data.id as string;
    const initiation = await initiatePayment(
      custId["sample-lifecycle"]!,
      orderId,
      fakeGateway,
      { name: "Sample Lifecycle", email: custEmail["sample-lifecycle"]! },
    );
    paymentTranIds.push(initiation.tranId);
    const Order = await getOrderModel();
    await Order.updateOne({ _id: orderId }, { $set: { paymentExpiresAt: new Date(Date.now() - 1_000) } });
    assert.equal(await expireOrderIfDue(orderId), true);
    assert.equal(await expireOrderIfDue(orderId), false);
    const expired = await Order.findById(orderId).lean();
    assert.equal(expired!.status, "cancelled");
    assert.equal(expired!.stockState, "released");
    const expiredAttempt = await (await getPaymentModel()).findOne({ tranId: initiation.tranId }).lean();
    assert.equal(expiredAttempt!.status, "expired");
    assert.deepEqual(await productStock(P.p1!.id), stockBefore);
  });

  it("supports mixed carts with one verified sandbox payment and genuine-only metrics", async () => {
    await createCustomer("sample-mixed");
    await addToCart("sample-mixed", P.p1!.id, 1);
    const Product = await getProductModel();
    const productCountBefore = await Product.countDocuments({});
    const stockBefore = await productStock(P.p1!.id);
    const today = dhakaDateString();
    const beforeReport = await req(
      "GET",
      `/api/v1/admin/reports/revenue?from=${today}&to=${today}`,
      { cookie: adminCookie },
    );
    assert.equal(beforeReport.res.status, 200, JSON.stringify(beforeReport.json));
    const sumReport = (rows: Array<{ grossOrderValuePoisha?: number; recognizedRevenuePoisha?: number }>) =>
      rows.reduce(
        (total, row) => ({
          gross: total.gross + (row.grossOrderValuePoisha ?? 0),
          revenue: total.revenue + (row.recognizedRevenuePoisha ?? 0),
        }),
        { gross: 0, revenue: 0 },
      );
    const before = sumReport(beforeReport.json.data.rows);

    const injectedPrice = await checkout("sample-mixed", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 1, pricePoisha: 1 }],
    });
    assert.equal(injectedPrice.res.status, 400);

    const placed = await checkout("sample-mixed", {
      paymentMethod: "sslcommerz",
      demoItems: [{ productId: TOMATO_DEMO_ID, quantity: 1 }],
    });
    assert.equal(placed.res.status, 201, JSON.stringify(placed.json));
    const order = placed.json.data;
    assert.equal(order.totals.subtotalPoisha, 20_000);
    assert.equal(order.genuineSubtotalPoisha, 10_000);
    assert.equal(order.genuineTotalPoisha, 10_000 + (order.totals.deliveryFeePoisha ?? 0));
    assert.equal(order.isTestData, false);
    assert.equal(order.demoCheckout, true);
    assert.equal(order.items.filter((item: { isTestData: boolean }) => item.isTestData).length, 1);
    assert.equal(order.items.filter((item: { isTestData: boolean }) => !item.isTestData).length, 1);
    assert.deepEqual(await productStock(P.p1!.id), {
      stock: stockBefore.stock,
      reserved: stockBefore.reserved + 1,
      available: stockBefore.available - 1,
    });
    assert.equal(await Product.countDocuments({}), productCountBefore);

    const initiation = await initiatePayment(
      custId["sample-mixed"]!,
      order.id,
      fakeGateway,
      { name: "Sample Mixed", email: custEmail["sample-mixed"]! },
    );
    paymentTranIds.push(initiation.tranId);
    const Payment = await getPaymentModel();
    const payment = await Payment.findOne({ tranId: initiation.tranId }).lean();
    assert.ok(payment);
    assert.equal(payment!.amountPoisha, order.totals.totalPoisha);
    assert.equal(payment!.isTestData, false);
    assert.equal(payment!.demoCheckout, true);
    assert.equal(payment!.seedBatchId, order.seedBatchId);

    const valId = `val-${suffix}-mixed`;
    registerValidation(valId, initiation.tranId, initiation.amountPoisha);
    const settlement = await processIpn(
      validIpn({ tranId: initiation.tranId, valId, amountPoisha: initiation.amountPoisha }),
      fakeGateway,
    );
    assert.equal(settlement.outcome, "paid");
    const afterStock = await productStock(P.p1!.id);
    assert.equal(afterStock.stock, stockBefore.stock - 1);
    assert.equal(afterStock.reserved, stockBefore.reserved);

    const afterReport = await req(
      "GET",
      `/api/v1/admin/reports/revenue?from=${today}&to=${today}`,
      { cookie: adminCookie },
    );
    assert.equal(afterReport.res.status, 200, JSON.stringify(afterReport.json));
    const after = sumReport(afterReport.json.data.rows);
    assert.equal(after.gross - before.gross, 10_000);
    assert.equal(after.revenue - before.revenue, order.genuineTotalPoisha);
  });
});

after(async () => {
  const Order = await getOrderModel();
  const Payment = await getPaymentModel();
  const Redemption = await getCouponRedemptionModel();
  const Coupon = await getCouponModel();
  const Cart = await getCartModel();
  const Product = await getProductModel();
  const Category = await getCategoryModel();
  const Store = await getStoreModel();
  const userIds = Object.values(custId);
  const orders = await Order.find({ userId: { $in: userIds } }).lean();
  const orderIdList = orders.map((o) => o._id);
  await Payment.deleteMany({ orderId: { $in: orderIdList } });
  await Redemption.deleteMany({ orderId: { $in: orderIdList.map(String) } });
  await Order.deleteMany({ userId: { $in: userIds } });
  await Redemption.deleteMany({ couponId: { $in: created.couponIds } });
  await Coupon.deleteMany({ _id: { $in: created.couponIds } });
  await Cart.deleteMany({ userId: { $in: userIds } });
  await Product.deleteMany({ _id: { $in: created.productIds } });
  await Category.deleteMany({ _id: { $in: created.categoryIds } });
  await Store.deleteMany({ _id: { $in: created.storeIds } });
  for (const email of testEmails) await cleanupEmail(email);
  assert.equal(await Order.countDocuments({ userId: { $in: userIds } }), 0);
  assert.equal(await Payment.countDocuments({ orderId: { $in: orderIdList } }), 0);
  assert.equal(await Product.countDocuments({ _id: { $in: created.productIds } }), 0);
  assert.equal(await getDb().collection("user").countDocuments({ email: { $in: testEmails } }), 0);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});
