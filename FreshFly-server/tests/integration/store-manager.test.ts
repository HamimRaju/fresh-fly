/**
 * Phase 6 store-manager API integration tests. Uses synthetic records and the
 * real Express app/Atlas; all records are tracked and precisely removed below.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase6-${label}-${suffix}@example.com`;
const uniq = (value: string) => `${value}-${suffix}`;
const ADDRESS = {
  name: "Phase Six Customer",
  phone: "01712345678",
  street: "Road 6, House 12",
  area: "Uttara",
  city: "Dhaka",
  postalCode: "1230",
};

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getStockAdjustmentModel } = await import("../../src/modules/inventory/inventory.model.js");
const { getCartModel } = await import("../../src/modules/cart/cart.model.js");
const { getCouponModel, getCouponRedemptionModel } = await import("../../src/modules/coupons/coupons.model.js");
const { getOrderModel } = await import("../../src/modules/orders/orders.model.js");
const { getPaymentModel } = await import("../../src/modules/payments/payments.model.js");
const { initiatePayment, processIpn } = await import("../../src/modules/payments/payments.service.js");
const { poishaToTakaString } = await import("../../src/integrations/sslcommerz/client.js");
import type {
  InitiateSessionInput,
  SslCommerzClient,
  ValidationResult,
} from "../../src/integrations/sslcommerz/client.js";
const { dhakaDateRange, dhakaDateString } =
  await import("../../src/modules/store-manager/reporting.logic.js");

let server: Server;
let baseUrl = "";
const testEmails: string[] = [];
const testUserIds: string[] = [];
const created = {
  categoryIds: [] as string[],
  storeIds: [] as string[],
  productIds: [] as string[],
  couponIds: [] as string[],
};
let adminCookie = "";
let managerACookie = "";
let managerBCookie = "";
let noStoreManagerCookie = "";
let customerCookie = "";
let customerId = "";
let customerEmail = "";
let storeAId = "";
let storeBId = "";
let categoryId = "";
let categorySlug = "";
const products: Record<string, { id: string; slug: string }> = {};
let couponCode = "";
let onlineOrderId = "";
let codOrderId = "";
let bOnlyOrderId = "";
let failedOrderId = "";
let paidTranId = "";

function cookieFrom(res: Response): string {
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

async function req(method: string, path: string, opts: { cookie?: string; body?: unknown } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, json, cookie: cookieFrom(res) };
}

async function signUp(label: string) {
  const email = emailFor(label);
  testEmails.push(email);
  const response = await req("POST", "/api/auth/sign-up/email", {
    body: { email, password: PASSWORD, name: `P6 ${label}` },
  });
  assert.ok(response.res.status >= 200 && response.res.status < 300, `signup ${label}: ${response.res.status}`);
  const userId = String(response.json.user.id);
  testUserIds.push(userId);
  return { email, userId };
}

async function signIn(email: string) {
  const response = await req("POST", "/api/auth/sign-in/email", { body: { email, password: PASSWORD } });
  assert.equal(response.res.status, 200);
  return response.cookie;
}

async function userDoc(email: string) {
  return getDb().collection("user").findOne({ email });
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

async function createProduct(label: string, managerCookie: string, body: Record<string, unknown>) {
  const response = await req("POST", "/api/v1/store-manager/products", {
    cookie: managerCookie,
    body: { categoryId, name: uniq(label), unit: "1kg", pricePoisha: 10_000, status: "active", ...body },
  });
  assert.equal(response.res.status, 201, `${label}: ${JSON.stringify(response.json)}`);
  const product = { id: response.json.data.id as string, slug: response.json.data.slug as string };
  products[label] = product;
  created.productIds.push(product.id);
  return product;
}

async function addToCart(productId: string, quantity = 1) {
  const response = await req("POST", "/api/v1/cart/items", {
    cookie: customerCookie,
    body: { productId, quantity },
  });
  assert.equal(response.res.status, 201, JSON.stringify(response.json));
}

async function placeOrder(paymentMethod: "cod" | "sslcommerz", options: { productIds: string[]; coupon?: string }) {
  await req("DELETE", "/api/v1/cart", { cookie: customerCookie });
  for (const productId of options.productIds) await addToCart(productId);
  const response = await req("POST", "/api/v1/orders", {
    cookie: customerCookie,
    body: {
      address: ADDRESS,
      deliveryMethod: "standard",
      paymentMethod,
      idempotencyKey: `p6-${suffix}-${Math.random().toString(36).slice(2, 12)}`,
      ...(options.coupon ? { couponCode: options.coupon } : {}),
    },
  });
  assert.equal(response.res.status, 201, JSON.stringify(response.json));
  return response.json.data as { id: string; publicOrderNo: string; paymentStatus: string };
}

let activeTranId = "";
let activeValId = "";
let activeAmountPoisha = 0;
const fakeGateway: SslCommerzClient = {
  isConfigured: () => true,
  async initiateSession(input: InitiateSessionInput) {
    return { gatewayPageUrl: `https://sandbox.example.test/${input.tranId}`, sessionKey: "phase6-fake" };
  },
  async validateTransaction(valId: string): Promise<ValidationResult> {
    assert.equal(valId, activeValId);
    return {
      status: "VALID",
      tranId: activeTranId,
      valId,
      amount: poishaToTakaString(activeAmountPoisha),
      currency: "BDT",
      bankTranId: "PHASE6-BANK-REF",
      cardBrand: "TEST",
      riskLevel: "0",
      raw: {},
    };
  },
  verifyIpnSignature: () => true,
};

async function verifyPayment(orderId: string, email: string, status: "VALID" | "FAILED") {
  const result = await initiatePayment(customerId, orderId, fakeGateway, { name: "P6 Customer", email });
  activeTranId = result.tranId;
  activeAmountPoisha = result.amountPoisha;
  if (status === "FAILED") {
    await processIpn(
      { tran_id: result.tranId, status: "FAILED", amount: poishaToTakaString(result.amountPoisha), currency: "BDT" },
      fakeGateway,
    );
    return result.tranId;
  }
  activeValId = `p6-val-${suffix}`;
  await processIpn(
    {
      tran_id: result.tranId,
      status: "VALID",
      val_id: activeValId,
      amount: poishaToTakaString(result.amountPoisha),
      currency: "BDT",
    },
    fakeGateway,
  );
  return result.tranId;
}

function shiftDate(date: string, deltaDays: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year!, month! - 1, day! + deltaDays));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const admin = await signUp("admin");
  await assignUserRole(admin.userId, "admin", null);
  adminCookie = await signIn(admin.email);

  const managerA = await signUp("manager-a");
  await assignUserRole(managerA.userId, "store_manager", null);
  const managerB = await signUp("manager-b");
  await assignUserRole(managerB.userId, "store_manager", null);
  const noStore = await signUp("manager-no-store");
  await assignUserRole(noStore.userId, "store_manager", null);
  noStoreManagerCookie = await signIn(noStore.email);

  const customer = await signUp("customer");
  customerId = customer.userId;
  customerEmail = customer.email;
  customerCookie = await signIn(customer.email);

  const category = await req("POST", "/api/v1/admin/categories", {
    cookie: adminCookie,
    body: { name: uniq("Phase Six Category") },
  });
  assert.equal(category.res.status, 201, JSON.stringify(category.json));
  categoryId = category.json.data.id;
  categorySlug = category.json.data.slug;
  created.categoryIds.push(categoryId);

  async function makeStore(name: string, managerId: string) {
    const store = await req("POST", "/api/v1/admin/stores", {
      cookie: adminCookie,
      body: { name: uniq(name), address: { area: "Dhaka" } },
    });
    assert.equal(store.res.status, 201, JSON.stringify(store.json));
    const id = store.json.data.id as string;
    created.storeIds.push(id);
    const assigned = await req("PATCH", `/api/v1/admin/stores/${id}`, {
      cookie: adminCookie,
      body: { managerId, status: "verified" },
    });
    assert.equal(assigned.res.status, 200, JSON.stringify(assigned.json));
    return id;
  }
  storeAId = await makeStore("Phase Six Alpha", managerA.userId);
  storeBId = await makeStore("Phase Six Beta", managerB.userId);
  managerACookie = await signIn((await userDoc(managerA.email))!.email as string);
  managerBCookie = await signIn((await userDoc(managerB.email))!.email as string);

  await createProduct("Main-Product", managerACookie, {
    sku: "P6-MAIN",
    stockQty: 30,
  });
  await createProduct("Low-Product", managerACookie, {
    sku: "P6-LOW",
    stockQty: 2,
  });
  await createProduct("Concurrent-Product", managerACookie, {
    sku: "P6-CONCURRENT",
    stockQty: 100,
  });
  await createProduct("Beta-Product", managerBCookie, {
    sku: "P6-MAIN",
    pricePoisha: 20_000,
    stockQty: 40,
  });

  const coupon = await req("POST", "/api/v1/admin/coupons", {
    cookie: adminCookie,
    body: { code: `P6-${suffix}`.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40), type: "fixed", valuePoisha: 3000 },
  });
  assert.equal(coupon.res.status, 201, JSON.stringify(coupon.json));
  couponCode = coupon.json.data.code;
  created.couponIds.push(coupon.json.data.id);
});

describe("manager authorization and product management", () => {
  it("requires a manager role and assigned store on manager endpoints", async () => {
    assert.equal((await req("GET", "/api/v1/store-manager/dashboard")).res.status, 401);
    assert.equal((await req("GET", "/api/v1/store-manager/dashboard", { cookie: customerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/dashboard", { cookie: adminCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/dashboard", { cookie: noStoreManagerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/orders", { cookie: noStoreManagerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/inventory", { cookie: noStoreManagerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/transactions?from=2026-12-01&to=2026-12-02", { cookie: noStoreManagerCookie })).res.status, 403);
    assert.equal((await req("GET", `/api/v1/store-manager/dashboard?storeId=${storeBId}`, { cookie: managerACookie })).res.status, 400);
  });

  it("supports manager product search/category/status filters and detail with strict store scope", async () => {
    const list = await req(
      "GET",
      `/api/v1/store-manager/products?q=P6-MAIN&category=${categorySlug}&status=active&page=1&limit=1`,
      { cookie: managerACookie },
    );
    assert.equal(list.res.status, 200, JSON.stringify(list.json));
    assert.equal(list.json.meta.total, 1);
    assert.equal(list.json.data[0].id, products["Main-Product"]!.id);
    assert.equal(list.json.data[0].sku, "P6-MAIN");

    const detail = await req("GET", `/api/v1/store-manager/products/${products["Main-Product"]!.id}`, {
      cookie: managerACookie,
    });
    assert.equal(detail.res.status, 200);
    assert.equal(detail.json.data.storeId, storeAId);
    assert.equal((await req("GET", `/api/v1/store-manager/products/${products["Main-Product"]!.id}`, { cookie: managerBCookie })).res.status, 404);
    assert.equal((await req("GET", "/api/v1/store-manager/products/not-an-object-id", { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("GET", `/api/v1/store-manager/products/${products["Main-Product"]!.id}?storeId=${storeBId}`, { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("GET", "/api/v1/store-manager/products?storeId=" + storeBId, { cookie: managerACookie })).res.status, 400);
  });

  it("supports activation/deactivation and rejects direct stock or privileged-field writes", async () => {
    const id = products["Main-Product"]!.id;
    const deactivate = await req("PATCH", `/api/v1/store-manager/products/${id}`, {
      cookie: managerACookie,
      body: { status: "archived" },
    });
    assert.equal(deactivate.res.status, 200);
    const activate = await req("PATCH", `/api/v1/store-manager/products/${id}`, {
      cookie: managerACookie,
      body: { status: "active", sku: "p6-main" },
    });
    assert.equal(activate.res.status, 200);
    assert.equal(activate.json.data.sku, "P6-MAIN");
    assert.equal((await req("PATCH", `/api/v1/store-manager/products/${id}`, { cookie: managerACookie, body: { stockQty: 5 } })).res.status, 400);
    assert.equal((await req("PATCH", `/api/v1/store-manager/products/${id}`, { cookie: managerACookie, body: { storeId: storeBId } })).res.status, 400);

    const duplicateSku = await req("PATCH", `/api/v1/store-manager/products/${id}`, {
      cookie: managerACookie,
      body: { sku: "P6-LOW" },
    });
    assert.equal(duplicateSku.res.status, 409);

    const createWithInvalidSku = await req("POST", "/api/v1/store-manager/products", {
      cookie: managerACookie,
      body: { name: uniq("Bad SKU"), unit: "pc", pricePoisha: 100, categoryId, sku: "bad sku" },
    });
    assert.equal(createWithInvalidSku.res.status, 400);
  });
});

describe("inventory listing and concurrent audited adjustments", () => {
  it("filters low stock and atomically adjusts stock with an immutable audit record", async () => {
    const lowList = await req("GET", "/api/v1/store-manager/inventory?lowStock=true", { cookie: managerACookie });
    assert.equal(lowList.res.status, 200, JSON.stringify(lowList.json));
    assert.ok(lowList.json.data.some((product: any) => product.id === products["Low-Product"]!.id));
    assert.ok(lowList.json.data.every((product: any) => product.storeId === storeAId && product.lowStock));
    assert.equal((await req("GET", `/api/v1/store-manager/inventory?storeId=${storeBId}`, { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/store-manager/inventory/not-an-id/adjustments", {
      cookie: managerACookie,
      body: { delta: 1, reason: "Valid reason" },
    })).res.status, 400);

    const invalidReason = await req("POST", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: 1, reason: "ok" },
    });
    assert.equal(invalidReason.res.status, 400);
    const negative = await req("POST", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: -3, reason: "Damaged units" },
    });
    assert.equal(negative.res.status, 409);
    const noChange = await req("POST", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: 0, reason: "No change" },
    });
    assert.equal(noChange.res.status, 400);
    const beforeAudit = await req("GET", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
    });
    assert.equal(beforeAudit.json.meta.total, 0);

    const adjustment = await req("POST", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: 1, reason: "Supplier delivery received" },
    });
    assert.equal(adjustment.res.status, 201, JSON.stringify(adjustment.json));
    assert.equal(adjustment.json.data.product.stockQty, 3);
    assert.equal(adjustment.json.data.adjustment.actorId, String((await userDoc(emailFor("manager-a")))!._id));
    assert.equal(adjustment.json.data.adjustment.storeId, storeAId);
    assert.equal(adjustment.json.data.adjustment.productId, products["Low-Product"]!.id);
    assert.equal(adjustment.json.data.adjustment.previousQty, 2);
    assert.equal(adjustment.json.data.adjustment.newQty, 3);
    assert.equal(adjustment.json.data.adjustment.reason, "Supplier delivery received");
    assert.ok(Number.isFinite(Date.parse(adjustment.json.data.adjustment.createdAt)));

    const foreignAdjust = await req("POST", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerBCookie,
      body: { delta: 1, reason: "Attempt cross-store change" },
    });
    assert.equal(foreignAdjust.res.status, 404);
    const foreignAudit = await req("GET", `/api/v1/store-manager/inventory/${products["Low-Product"]!.id}/adjustments`, {
      cookie: managerBCookie,
    });
    assert.equal(foreignAudit.res.status, 404);
  });

  it("serializes concurrent increments without lost updates and logs every successful change", async () => {
    const id = products["Concurrent-Product"]!.id;
    const runs = await Promise.all(
      Array.from({ length: 8 }, () =>
        req("POST", `/api/v1/store-manager/inventory/${id}/adjustments`, {
          cookie: managerACookie,
          body: { delta: 1, reason: "Cycle count correction" },
        }),
      ),
    );
    assert.deepEqual(runs.map((run) => run.res.status), Array(8).fill(201));
    const product = await req("GET", `/api/v1/store-manager/products/${id}`, { cookie: managerACookie });
    assert.equal(product.json.data.stockQty, 108);
    const audit = await req("GET", `/api/v1/store-manager/inventory/${id}/adjustments?limit=20`, {
      cookie: managerACookie,
    });
    assert.equal(audit.json.meta.total, 8);
    assert.equal(new Set(audit.json.data.map((entry: any) => entry.id)).size, 8);
    assert.ok(audit.json.data.every((entry: any) => entry.actorId && entry.reason === "Cycle count correction"));
  });
});

describe("store-scoped orders, fulfilment and payment immutability", () => {
  it("builds verified SSL and COD fixtures and preserves inventory reservations", async () => {
    const online = await placeOrder("sslcommerz", {
      productIds: [products["Main-Product"]!.id, products["Beta-Product"]!.id],
      coupon: couponCode,
    });
    onlineOrderId = online.id;
    const Order = await getOrderModel();
    const pending = await Order.findById(online.id).lean();
    assert.equal(pending!.status, "pending_payment");
    assert.equal(pending!.fulfilmentGroups.length, 2);

    const reserveGuard = await req("POST", `/api/v1/store-manager/inventory/${products["Main-Product"]!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: -30, reason: "Attempt to remove reserved units" },
    });
    assert.equal(reserveGuard.res.status, 409);
    const Product = await getProductModel();
    const stillReserved = await Product.findById(products["Main-Product"]!.id).lean();
    assert.equal(stillReserved!.stockQty, 30);
    assert.equal(stillReserved!.reservedQty, 1);

    paidTranId = await verifyPayment(online.id, customerEmail, "VALID");
    const paid = await Order.findById(online.id).lean();
    assert.equal(paid!.paymentStatus, "paid");
    assert.ok(paid!.fulfilmentGroups.every((group) => group.status === "confirmed"));

    const cod = await placeOrder("cod", { productIds: [products["Main-Product"]!.id] });
    codOrderId = cod.id;
    const bOnly = await placeOrder("cod", { productIds: [products["Beta-Product"]!.id] });
    bOnlyOrderId = bOnly.id;

    const failed = await placeOrder("sslcommerz", { productIds: [products["Main-Product"]!.id] });
    failedOrderId = failed.id;
    await verifyPayment(failed.id, customerEmail, "FAILED");
    const cannotFulfilPendingPayment = await req("PATCH", `/api/v1/store-manager/orders/${failed.id}/fulfilment`, {
      cookie: managerACookie,
      body: { status: "processing" },
    });
    assert.equal(cannotFulfilPendingPayment.res.status, 409);
    assert.equal((await req("POST", `/api/v1/orders/${failed.id}/cancel`, { cookie: customerCookie })).res.status, 200);

    const dayBefore = dhakaDateRange(shiftDate(dhakaDateString(), -2));
    const OrderCollection = Order.collection;
    await OrderCollection.updateOne(
      { _id: new ObjectId(cod.id) },
      { $set: { createdAt: new Date(dayBefore.from.getTime() + 12 * 60 * 60 * 1000) } },
    );
  });

  it("returns only the caller's store group/items and hides other-store order ids", async () => {
    const aDetail = await req("GET", `/api/v1/store-manager/orders/${onlineOrderId}`, { cookie: managerACookie });
    const bDetail = await req("GET", `/api/v1/store-manager/orders/${onlineOrderId}`, { cookie: managerBCookie });
    assert.equal(aDetail.res.status, 200);
    assert.equal(bDetail.res.status, 200);
    assert.equal(aDetail.json.data.fulfilment.storeId, storeAId);
    assert.deepEqual(aDetail.json.data.fulfilment.items.map((item: any) => item.productId), [products["Main-Product"]!.id]);
    assert.equal(aDetail.json.data.fulfilment.grossOrderValuePoisha, 10_000);
    assert.equal(bDetail.json.data.fulfilment.storeId, storeBId);
    assert.deepEqual(bDetail.json.data.fulfilment.items.map((item: any) => item.productId), [products["Beta-Product"]!.id]);
    assert.equal(bDetail.json.data.fulfilment.grossOrderValuePoisha, 20_000);
    assert.equal("userId" in aDetail.json.data, false);
    assert.equal("fulfilmentGroups" in aDetail.json.data, false);
    assert.equal("tranId" in aDetail.json.data, false);

    assert.equal((await req("GET", `/api/v1/store-manager/orders/${bOnlyOrderId}`, { cookie: managerACookie })).res.status, 404);
    assert.equal((await req("GET", "/api/v1/store-manager/orders/not-an-id", { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("GET", `/api/v1/store-manager/orders/${onlineOrderId}`, { cookie: noStoreManagerCookie })).res.status, 403);
    const aList = await req("GET", "/api/v1/store-manager/orders?page=1&limit=2", { cookie: managerACookie });
    assert.equal(aList.res.status, 200);
    assert.ok(aList.json.data.every((order: any) => order.fulfilment.storeId === storeAId));
    assert.ok(!aList.json.data.some((order: any) => order.id === bOnlyOrderId));
  });

  it("lists read-only payment attempts with only this store's allocated merchandise value", async () => {
    const today = dhakaDateString();
    const aTransactions = await req(
      "GET",
      `/api/v1/store-manager/transactions?from=${today}&to=${today}&page=1&limit=10`,
      { cookie: managerACookie },
    );
    assert.equal(aTransactions.res.status, 200, JSON.stringify(aTransactions.json));
    assert.equal(aTransactions.json.meta.total, 2);
    assert.deepEqual(
      new Set(aTransactions.json.data.map((transaction: any) => transaction.status)),
      new Set(["paid", "failed"]),
    );
    const online = aTransactions.json.data.find((transaction: any) => transaction.status === "paid");
    assert.equal(online.storeAmountPoisha, 9_000);
    assert.equal("tranId" in online, false);
    assert.equal("amountPoisha" in online, false, "full multi-store gateway amount must not be exposed");
    assert.equal((await req("GET", `/api/v1/store-manager/transactions?from=${today}&to=${today}&storeId=${storeBId}`, { cookie: managerACookie })).res.status, 400);

    const bTransactions = await req(
      "GET",
      `/api/v1/store-manager/transactions?from=${today}&to=${today}`,
      { cookie: managerBCookie },
    );
    assert.equal(bTransactions.res.status, 200);
    assert.equal(bTransactions.json.meta.total, 1);
    assert.equal(bTransactions.json.data[0].storeAmountPoisha, 18_000);
    assert.equal((await req("GET", `/api/v1/store-manager/transactions?from=${today}&to=${today}&storeId=${storeAId}`, { cookie: managerBCookie })).res.status, 400);
  });

  it("enforces sequential, idempotent group transitions and cannot change payment state", async () => {
    const invalid = await req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
      cookie: managerACookie,
      body: { status: "delivered" },
    });
    assert.equal(invalid.res.status, 409);

    const paymentTamper = await req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
      cookie: managerACookie,
      body: { status: "processing", paymentStatus: "paid" },
    });
    assert.equal(paymentTamper.res.status, 400);
    const storeIdTamper = await req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
      cookie: managerACookie,
      body: { status: "processing", storeId: storeBId },
    });
    assert.equal(storeIdTamper.res.status, 400);

    const Payment = await getPaymentModel();
    const ledgerBefore = await Payment.findOne({ tranId: paidTranId }).lean();
    const parallel = await Promise.all([
      req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
        cookie: managerACookie,
        body: { status: "processing" },
      }),
      req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
        cookie: managerACookie,
        body: { status: "processing" },
      }),
    ]);
    assert.deepEqual(parallel.map((response) => response.res.status), [200, 200]);
    const aProcessing = await req("GET", `/api/v1/store-manager/orders/${onlineOrderId}`, { cookie: managerACookie });
    const bUnchanged = await req("GET", `/api/v1/store-manager/orders/${onlineOrderId}`, { cookie: managerBCookie });
    assert.equal(aProcessing.json.data.fulfilment.status, "processing");
    assert.equal(bUnchanged.json.data.fulfilment.status, "confirmed");

    const bProcessing = await req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
      cookie: managerBCookie,
      body: { status: "processing" },
    });
    assert.equal(bProcessing.res.status, 200);
    for (const [cookie, status] of [[managerACookie, "out_for_delivery"], [managerBCookie, "out_for_delivery"], [managerACookie, "delivered"], [managerBCookie, "delivered"]] as const) {
      const transition = await req("PATCH", `/api/v1/store-manager/orders/${onlineOrderId}/fulfilment`, {
        cookie,
        body: { status },
      });
      assert.equal(transition.res.status, 200, JSON.stringify(transition.json));
    }

    const codDelivered = await req("PATCH", `/api/v1/store-manager/orders/${codOrderId}/fulfilment`, {
      cookie: managerACookie,
      body: { status: "processing" },
    });
    assert.equal(codDelivered.res.status, 200);
    assert.equal((await req("PATCH", `/api/v1/store-manager/orders/${codOrderId}/fulfilment`, { cookie: managerACookie, body: { status: "out_for_delivery" } })).res.status, 200);
    const codDone = await req("PATCH", `/api/v1/store-manager/orders/${codOrderId}/fulfilment`, { cookie: managerACookie, body: { status: "delivered" } });
    assert.equal(codDone.res.status, 200);
    assert.equal(codDone.json.data.paymentStatus, "unpaid", "fulfilment must not mark COD paid");

    const ledgerAfter = await Payment.findOne({ tranId: paidTranId }).lean();
    assert.equal(ledgerAfter!.status, ledgerBefore!.status);
    assert.equal(ledgerAfter!.amountPoisha, ledgerBefore!.amountPoisha);
    assert.equal(ledgerAfter!.tranId, ledgerBefore!.tranId);
    const mainOrder = await (await getOrderModel()).findById(onlineOrderId).lean();
    assert.equal(mainOrder!.paymentStatus, "paid");
  });
});

describe("dashboard and bounded store reports", () => {
  it("uses Bangladesh business day, store-only counts and verified revenue", async () => {
    const today = dhakaDateString();
    const dashboard = await req("GET", "/api/v1/store-manager/dashboard", { cookie: managerACookie });
    assert.equal(dashboard.res.status, 200, JSON.stringify(dashboard.json));
    assert.equal(dashboard.json.data.businessTimezone, "Asia/Dhaka");
    assert.equal(dashboard.json.data.products.total, 3);
    assert.equal(dashboard.json.data.products.active, 3);
    assert.equal(dashboard.json.data.products.lowStock, 1);
    assert.equal(dashboard.json.data.today.date, today);
    assert.equal(dashboard.json.data.today.orderCount, 2);
    assert.equal(dashboard.json.data.today.grossOrderValuePoisha, 20_000);
    assert.equal(dashboard.json.data.today.recognizedRevenuePoisha, 9_000);
    assert.equal(dashboard.json.data.ordersByFulfilmentStatus.delivered, 2);
    assert.equal(dashboard.json.data.ordersByFulfilmentStatus.cancelled, 1);
    const bDashboard = await req("GET", "/api/v1/store-manager/dashboard", { cookie: managerBCookie });
    assert.equal(bDashboard.json.data.products.total, 1);
    assert.equal(bDashboard.json.data.today.orderCount, 2);

    const todayReport = await req("GET", `/api/v1/store-manager/reports?from=${today}&to=${today}`, {
      cookie: managerACookie,
    });
    assert.equal(todayReport.res.status, 200, JSON.stringify(todayReport.json));
    assert.equal(todayReport.json.data.orders.total, 2);
    assert.equal(todayReport.json.data.sales.grossOrderValuePoisha, 20_000);
    assert.equal(todayReport.json.data.sales.recognizedRevenuePoisha, 9_000);
    assert.equal(todayReport.json.data.orders.cancelled, 1);
    assert.equal(todayReport.json.data.orders.failedPaymentAttempts, 1);
    assert.equal(todayReport.json.data.productPerformance[0].productId, products["Main-Product"]!.id);
    assert.equal(todayReport.json.data.productPerformance[0].recognizedRevenuePoisha, 9_000);
    assert.equal(todayReport.json.data.inventory.lowStockProducts, 1);

    const olderRange = `${shiftDate(today, -2)}&to=${today}`;
    const allThree = await req("GET", `/api/v1/store-manager/sales?from=${olderRange}`, { cookie: managerACookie });
    assert.equal(allThree.res.status, 200, JSON.stringify(allThree.json));
    assert.equal(allThree.json.data.orders.total, 3);
    assert.equal(allThree.json.data.sales.grossOrderValuePoisha, 30_000);
    assert.equal(allThree.json.data.sales.recognizedRevenuePoisha, 9_000);
    assert.equal(allThree.json.data.period.timezone, "Asia/Dhaka");
  });

  it("excludes refunded attempts and rejects invalid, unbounded, or cross-store report filters", async () => {
    const Payment = await getPaymentModel();
    const payment = await Payment.findOne({ tranId: paidTranId }).lean();
    assert.ok(payment);
    await Payment.updateOne({ _id: payment!._id }, { $set: { status: "refunded" } });
    try {
      const today = dhakaDateString();
      const report = await req("GET", `/api/v1/store-manager/reports?from=${today}&to=${today}`, {
        cookie: managerACookie,
      });
      assert.equal(report.json.data.sales.recognizedRevenuePoisha, 0);
      assert.equal(report.json.data.orders.refundedOrRefundPending, 1);
    } finally {
      await Payment.updateOne({ _id: payment!._id }, { $set: { status: "paid" } });
    }
    assert.equal((await req("GET", "/api/v1/store-manager/reports?from=2026-01-02&to=2025-01-01", { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("GET", "/api/v1/store-manager/reports?from=2025-01-01&to=2026-01-02", { cookie: managerACookie })).res.status, 400);
    assert.equal((await req("GET", `/api/v1/store-manager/reports?from=${dhakaDateString()}&to=${dhakaDateString()}&storeId=${storeBId}`, { cookie: managerACookie })).res.status, 400);

    const bReport = await req("GET", `/api/v1/store-manager/reports?from=${dhakaDateString()}&to=${dhakaDateString()}`, {
      cookie: managerBCookie,
    });
    assert.equal(bReport.res.status, 200);
    assert.equal(bReport.json.data.sales.grossOrderValuePoisha, 40_000);
    assert.equal(bReport.json.data.sales.recognizedRevenuePoisha, 18_000);
    assert.equal(bReport.json.data.orders.total, 2);
  });
});

after(async () => {
  try {
    const Order = await getOrderModel();
    const Payment = await getPaymentModel();
    const Redemption = await getCouponRedemptionModel();
    const Coupon = await getCouponModel();
    const Cart = await getCartModel();
    const Adjustment = await getStockAdjustmentModel();
    const Product = await getProductModel();
    const Category = await getCategoryModel();
    const Store = await getStoreModel();
    const orders = await Order.find({ userId: { $in: testUserIds } }).select("_id").lean();
    const orderIds = orders.map((order) => order._id);
    await Payment.deleteMany({ orderId: { $in: orderIds } });
    await Redemption.deleteMany({ couponId: { $in: created.couponIds } });
    await Order.deleteMany({ userId: { $in: testUserIds } });
    await Cart.deleteMany({ userId: { $in: testUserIds } });
    await Adjustment.deleteMany({ storeId: { $in: created.storeIds } });
    await Coupon.deleteMany({ _id: { $in: created.couponIds } });
    await Product.deleteMany({ _id: { $in: created.productIds } });
    await Category.deleteMany({ _id: { $in: created.categoryIds } });
    await Store.deleteMany({ _id: { $in: created.storeIds } });
    for (const email of testEmails) await cleanupEmail(email);
    assert.equal(await Order.countDocuments({ _id: { $in: orderIds } }), 0, "test orders leaked");
    assert.equal(await Payment.countDocuments({ orderId: { $in: orderIds } }), 0, "test payments leaked");
    assert.equal(await Adjustment.countDocuments({ storeId: { $in: created.storeIds } }), 0, "stock audit records leaked");
    assert.equal(await Product.countDocuments({ _id: { $in: created.productIds } }), 0, "test products leaked");
    assert.equal(await getDb().collection("user").countDocuments({ email: { $in: testEmails } }), 0, "test users leaked");
  } finally {
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await closeDatabase();
  }
});

void storeAId;
void storeBId;
void failedOrderId;
void categoryId;
