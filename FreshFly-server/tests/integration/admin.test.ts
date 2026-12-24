/**
 * Phase 7 admin API integration coverage. Runs against the configured,
 * isolated test database only; all created records use this run's suffix.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase7-${label}-${suffix}@example.com`;
const uniq = (value: string) => `${value}-${suffix}`;

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getReviewModel } = await import("../../src/modules/reviews/reviews.model.js");
const { getCouponModel, getCouponRedemptionModel } = await import("../../src/modules/coupons/coupons.model.js");
const { getOrderModel } = await import("../../src/modules/orders/orders.model.js");
const { getPaymentModel } = await import("../../src/modules/payments/payments.model.js");
const { getAdminAuditModel } = await import("../../src/modules/admin/admin.model.js");
const { getDeliveryConfigModel } = await import("../../src/modules/delivery/delivery-config.model.js");
const { dhakaDateString } = await import("../../src/modules/store-manager/reporting.logic.js");

let server: Server;
let baseUrl = "";
let adminCookie = "";
let customerCookie = "";
let managerCookie = "";
let adminId = "";
let customerId = "";
let managerId = "";
const emails: string[] = [];
const userIds: string[] = [];
const fixture = {
  categoryIds: [] as string[],
  storeIds: [] as string[],
  productIds: [] as string[],
  couponIds: [] as string[],
  reviewIds: [] as string[],
  orderIds: [] as string[],
  paymentIds: [] as string[],
};
let deliveryConfigBefore: Record<string, unknown> | null = null;
let deliveryConfigTouched = false;

function cookieFrom(res: Response): string {
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

async function req(method: string, path: string, options: { cookie?: string; body?: unknown } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, json, cookie: cookieFrom(res) };
}

async function signUp(label: string) {
  const email = emailFor(label);
  emails.push(email);
  const response = await req("POST", "/api/auth/sign-up/email", {
    body: { email, password: PASSWORD, name: `P7 ${label}` },
  });
  assert.ok(response.res.status >= 200 && response.res.status < 300, `signup ${label}: ${response.res.status}`);
  const id = String(response.json.user.id);
  userIds.push(id);
  return { email, id };
}

async function signIn(email: string) {
  const response = await req("POST", "/api/auth/sign-in/email", {
    body: { email, password: PASSWORD },
  });
  assert.equal(response.res.status, 200);
  return response.cookie;
}

async function cleanupEmail(email: string) {
  const db = getDb();
  const user = await db.collection("user").findOne({ email });
  if (!user) return;
  const ids = [user._id as ObjectId, String(user._id)];
  await db.collection("session").deleteMany({ userId: { $in: ids } } as never);
  await db.collection("account").deleteMany({ userId: { $in: ids } } as never);
  await db.collection("verification").deleteMany({ identifier: email } as never);
  await db.collection("user").deleteOne({ _id: user._id } as never);
}

async function createOrder(input: {
  label: string;
  paymentMethod: "cod" | "sslcommerz";
  status: "confirmed" | "pending_payment" | "cancelled" | "delivered";
  paymentStatus: "unpaid" | "paid";
  paymentAttempt?: "paid" | "initiated" | "refunded";
  riskHold?: boolean;
  groupStatus?: string;
}) {
  const Order = await getOrderModel();
  const publicOrderNo = `#FF-P7-${suffix}-${input.label}`.slice(0, 60);
  const doc = await Order.create({
    publicOrderNo,
    userId: new ObjectId(customerId),
    idempotencyKey: `p7-${suffix}-${input.label}`,
    items: [],
    totals: { subtotalPoisha: 10_000, discountPoisha: 0, deliveryFeePoisha: 0, totalPoisha: 10_000 },
    currency: "BDT",
    address: { name: "Test Customer", phone: "01712345678", street: "Road 1", city: "Dhaka" },
    billingAddress: { name: "Test Customer", phone: "01712345678", street: "Road 1", city: "Dhaka" },
    deliveryMethod: "standard",
    paymentMethod: input.paymentMethod,
    status: input.status,
    paymentStatus: input.paymentStatus,
    stockState: "released",
    fulfilmentGroups: [
      { storeId: new ObjectId(fixture.storeIds[0]!), status: input.groupStatus ?? input.status, productIds: [] },
    ],
  });
  fixture.orderIds.push(String(doc._id));
  if (input.paymentAttempt) {
    const Payment = await getPaymentModel();
    const payment = await Payment.create({
      orderId: doc._id,
      publicOrderNo,
      userId: new ObjectId(customerId),
      tranId: `p7-${suffix.slice(-8)}-${input.label}`.slice(0, 30),
      amountPoisha: 10_000,
      currency: "BDT",
      status: input.paymentAttempt,
      riskHold: input.riskHold ?? false,
      gatewayStatus: input.paymentAttempt === "paid" ? "VALID" : null,
    });
    fixture.paymentIds.push(String(payment._id));
  }
  return doc;
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  baseUrl = `http://127.0.0.1:${address.port}`;

  const admin = await signUp("admin");
  adminId = admin.id;
  await assignUserRole(admin.id, "admin", null);
  adminCookie = await signIn(admin.email);

  const customer = await signUp("customer");
  customerId = customer.id;
  customerCookie = await signIn(customer.email);

  const manager = await signUp("manager");
  managerId = manager.id;
  const roleChange = await req("PATCH", `/api/v1/admin/users/${manager.id}`, {
    cookie: adminCookie,
    body: { role: "store_manager" },
  });
  assert.equal(roleChange.res.status, 200, JSON.stringify(roleChange.json));

  const category = await req("POST", "/api/v1/admin/categories", {
    cookie: adminCookie,
    body: { name: uniq("Admin Test Category") },
  });
  assert.equal(category.res.status, 201, JSON.stringify(category.json));
  fixture.categoryIds.push(category.json.data.id);

  for (const label of ["alpha", "beta"]) {
    const created = await req("POST", "/api/v1/admin/stores", {
      cookie: adminCookie,
      body: { name: uniq(`Admin Store ${label}`), address: { area: "Dhaka" } },
    });
    assert.equal(created.res.status, 201, JSON.stringify(created.json));
    fixture.storeIds.push(created.json.data.id);
  }
});

describe("admin-only boundaries and user access management", () => {
  it("denies anonymous and customer admin access and rejects self-escalation inputs", async () => {
    assert.equal((await req("GET", "/api/v1/admin/dashboard")).res.status, 401);
    assert.equal((await req("GET", "/api/v1/admin/dashboard", { cookie: customerCookie })).res.status, 403);
    assert.equal(
      (await req("PATCH", `/api/v1/admin/users/${customerId}`, {
        cookie: adminCookie,
        body: { role: "admin", emailVerified: true },
      })).res.status,
      400,
    );
    assert.equal(
      (await req("PATCH", `/api/v1/admin/users/${adminId}`, {
        cookie: adminCookie,
        body: { role: "customer" },
      })).res.status,
      409,
    );
  });

  it("searches/paginates safe user DTOs, suspends access, revokes sessions, and restores active status", async () => {
    const listed = await req("GET", `/api/v1/admin/users?q=${encodeURIComponent("P7 customer")}&page=1&limit=5`, {
      cookie: adminCookie,
    });
    assert.equal(listed.res.status, 200, JSON.stringify(listed.json));
    assert.ok(listed.json.data.some((user: { id: string }) => user.id === customerId));
    assert.equal("password" in listed.json.data[0], false);

    const suspended = await req("PATCH", `/api/v1/admin/users/${customerId}`, {
      cookie: adminCookie,
      body: { status: "suspended" },
    });
    assert.equal(suspended.res.status, 200, JSON.stringify(suspended.json));
    assert.equal(suspended.json.data.status, "suspended");
    assert.equal((await req("GET", "/api/v1/users/me", { cookie: customerCookie })).res.status, 401);

    const restored = await req("PATCH", `/api/v1/admin/users/${customerId}`, {
      cookie: adminCookie,
      body: { status: "active" },
    });
    assert.equal(restored.res.status, 200);
    customerCookie = await signIn(emailFor("customer"));
    assert.equal((await req("GET", "/api/v1/users/me", { cookie: customerCookie })).res.status, 200);
  });
});

describe("admin store assignment, catalogue moderation, and coupons", () => {
  it("serializes concurrent manager assignments and applies approve/reject/activation transitions", async () => {
    const assignments = await Promise.all(
      fixture.storeIds.map((storeId) =>
        req("PATCH", `/api/v1/admin/stores/${storeId}`, {
          cookie: adminCookie,
          body: { managerId },
        }),
      ),
    );
    assert.deepEqual(assignments.map((item) => item.res.status).sort(), [200, 409]);
    const winnerIndex = assignments.findIndex((item) => item.res.status === 200);
    const assignedStoreId = fixture.storeIds[winnerIndex]!;
    const otherStoreId = fixture.storeIds[1 - winnerIndex]!;
    const approved = await req("PATCH", `/api/v1/admin/stores/${assignedStoreId}`, {
      cookie: adminCookie,
      body: { status: "verified" },
    });
    assert.equal(approved.res.status, 200, JSON.stringify(approved.json));
    managerCookie = await signIn(emailFor("manager"));

    const rejected = await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
      cookie: adminCookie,
      body: { status: "rejected" },
    });
    assert.equal(rejected.res.status, 200);
    assert.equal(rejected.json.data.status, "rejected");
    const updatedStore = await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
      cookie: adminCookie,
      body: { name: uniq("Updated Admin Store"), address: { area: "Mirpur" }, isOpen: false },
    });
    assert.equal(updatedStore.res.status, 200, JSON.stringify(updatedStore.json));
    assert.equal(updatedStore.json.data.address.area, "Mirpur");
    assert.equal(updatedStore.json.data.isOpen, false);
    assert.equal(
      (await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
        cookie: adminCookie,
        body: { status: "pending" },
      })).res.status,
      200,
    );
    assert.equal(
      (await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
        cookie: adminCookie,
        body: { status: "verified" },
      })).res.status,
      200,
    );
    assert.equal(
      (await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
        cookie: adminCookie,
        body: { status: "suspended" },
      })).res.status,
      200,
    );
    assert.equal(
      (await req("PATCH", `/api/v1/admin/stores/${otherStoreId}`, {
        cookie: adminCookie,
        body: { status: "verified" },
      })).res.status,
      200,
    );
  });

  it("moderates products/reviews and manages coupon state through their owning services", async () => {
    const categoryId = fixture.categoryIds[0]!;
    const product = await req("POST", "/api/v1/store-manager/products", {
      cookie: managerCookie,
      body: {
        name: uniq("Moderated Product"),
        unit: "1kg",
        pricePoisha: 1000,
        categoryId,
        stockQty: 5,
        status: "active",
      },
    });
    assert.equal(product.res.status, 201, JSON.stringify(product.json));
    fixture.productIds.push(product.json.data.id);

    const moderation = await req("PATCH", `/api/v1/admin/products/${product.json.data.id}`, {
      cookie: adminCookie,
      body: { status: "draft" },
    });
    assert.equal(moderation.res.status, 200);
    assert.equal(moderation.json.data.status, "draft");
    await req("PATCH", `/api/v1/admin/products/${product.json.data.id}`, {
      cookie: adminCookie,
      body: { status: "active" },
    });

    const review = await req("POST", `/api/v1/products/${product.json.data.slug}/reviews`, {
      cookie: customerCookie,
      body: { rating: 2, comment: "Needs moderation" },
    });
    assert.equal(review.res.status, 201, JSON.stringify(review.json));
    fixture.reviewIds.push(review.json.data.id);
    const reviewList = await req("GET", `/api/v1/admin/reviews?productId=${product.json.data.id}`, {
      cookie: adminCookie,
    });
    assert.equal(reviewList.res.status, 200);
    assert.equal(reviewList.json.meta.total, 1);
    const deletion = await req("DELETE", `/api/v1/admin/reviews/${review.json.data.id}`, {
      cookie: adminCookie,
    });
    assert.equal(deletion.res.status, 200);
    const updatedProduct = await (await getProductModel()).findById(product.json.data.id).lean();
    assert.equal(updatedProduct!.reviewCount, 0);
    assert.equal(updatedProduct!.ratingAvg, 0);

    const coupon = await req("POST", "/api/v1/admin/coupons", {
      cookie: adminCookie,
      body: { code: `P7-${suffix}`.slice(0, 40), type: "fixed", valuePoisha: 500 },
    });
    assert.equal(coupon.res.status, 201, JSON.stringify(coupon.json));
    fixture.couponIds.push(coupon.json.data.id);
    assert.equal(
      (await req("PATCH", `/api/v1/admin/coupons/${coupon.json.data.id}`, {
        cookie: adminCookie,
        body: { isActive: false },
      })).res.status,
      200,
    );
  });
});

describe("admin order/payment oversight and financial reporting", () => {
  it("shows cross-store orders/payments while preserving IPN authority and refund exclusions", async () => {
    const validOnline = await createOrder({
      label: "online-paid",
      paymentMethod: "sslcommerz",
      status: "confirmed",
      paymentStatus: "paid",
      paymentAttempt: "paid",
    });
    await createOrder({
      label: "online-pending",
      paymentMethod: "sslcommerz",
      status: "pending_payment",
      paymentStatus: "unpaid",
      paymentAttempt: "initiated",
    });
    await createOrder({
      label: "online-refunded",
      paymentMethod: "sslcommerz",
      status: "confirmed",
      paymentStatus: "paid",
      paymentAttempt: "refunded",
    });
    await createOrder({
      label: "online-cancelled",
      paymentMethod: "sslcommerz",
      status: "cancelled",
      paymentStatus: "paid",
      paymentAttempt: "paid",
    });
    await createOrder({
      label: "online-risk",
      paymentMethod: "sslcommerz",
      status: "confirmed",
      paymentStatus: "paid",
      paymentAttempt: "paid",
      riskHold: true,
    });
    await createOrder({
      label: "cod-collected",
      paymentMethod: "cod",
      status: "delivered",
      paymentStatus: "paid",
    });
    const codUnpaid = await createOrder({
      label: "cod-unpaid",
      paymentMethod: "cod",
      status: "confirmed",
      paymentStatus: "unpaid",
    });

    const orderList = await req("GET", "/api/v1/admin/orders?page=1&limit=20", { cookie: adminCookie });
    assert.equal(orderList.res.status, 200, JSON.stringify(orderList.json));
    assert.ok(orderList.json.data.some((order: { id: string }) => order.id === String(validOnline._id)));

    const detail = await req("GET", `/api/v1/admin/orders/${encodeURIComponent(validOnline.publicOrderNo)}`, { cookie: adminCookie });
    assert.equal(detail.res.status, 200, JSON.stringify(detail.json));
    assert.equal(detail.json.data.payments.length, 1);
    assert.equal("gatewayUrl" in detail.json.data.payments[0], false);
    assert.equal("valId" in detail.json.data.payments[0], false);

    const paymentList = await req("GET", "/api/v1/admin/payments?page=1&limit=20", { cookie: adminCookie });
    assert.equal(paymentList.res.status, 200);
    assert.ok(paymentList.json.data.every((payment: Record<string, unknown>) => !("gatewayUrl" in payment)));

    const cancel = await req("PATCH", `/api/v1/admin/orders/${encodeURIComponent(codUnpaid.publicOrderNo)}/status`, {
      cookie: adminCookie,
      body: { status: "cancelled" },
    });
    assert.equal(cancel.res.status, 200, JSON.stringify(cancel.json));
    const forbiddenCancel = await req("PATCH", `/api/v1/admin/orders/${encodeURIComponent(validOnline.publicOrderNo)}/status`, {
      cookie: adminCookie,
      body: { status: "cancelled" },
    });
    assert.equal(forbiddenCancel.res.status, 409);

    const today = dhakaDateString();
    const revenue = await req("GET", `/api/v1/admin/reports/revenue?from=${today}&to=${today}`, {
      cookie: adminCookie,
    });
    assert.equal(revenue.res.status, 200, JSON.stringify(revenue.json));
    assert.equal(
      revenue.json.data.rows.reduce(
        (sum: number, row: { recognizedRevenuePoisha: number }) => sum + row.recognizedRevenuePoisha,
        0,
      ),
      20_000,
    );
    for (const kind of ["sales", "orders", "users", "stores", "products"]) {
      const report = await req("GET", `/api/v1/admin/reports/${kind}?from=${today}&to=${today}`, {
        cookie: adminCookie,
      });
      assert.equal(report.res.status, 200, `${kind}: ${JSON.stringify(report.json)}`);
    }

    const dashboard = await req("GET", "/api/v1/admin/dashboard", { cookie: adminCookie });
    assert.equal(dashboard.res.status, 200, JSON.stringify(dashboard.json));
    assert.equal(dashboard.json.data.revenuePoisha >= 20_000, true);
  });
});

describe("admin delivery configuration and audit trail", () => {
  it("applies validated delivery overrides and records sensitive actions", async () => {
    const Config = await getDeliveryConfigModel();
    deliveryConfigBefore = (await Config.findOne({ key: "delivery" }).lean()) as unknown as Record<string, unknown> | null;
    deliveryConfigTouched = true;
    const saved = await req("PATCH", "/api/v1/admin/delivery-config", {
      cookie: adminCookie,
      body: { standardFeePoisha: 1234, coverageAreas: ["Dhaka", "Uttara"] },
    });
    assert.equal(saved.res.status, 200, JSON.stringify(saved.json));
    assert.equal(saved.json.data.standardFeePoisha, 1234);
    const coverage = await req("GET", "/api/v1/delivery/coverage?address=Uttara", {});
    assert.equal(coverage.res.status, 200, JSON.stringify(coverage.json));
    assert.equal(coverage.json.data.covered, true);

    const audit = await req("GET", "/api/v1/admin/audit-logs?page=1&limit=100", { cookie: adminCookie });
    assert.equal(audit.res.status, 200, JSON.stringify(audit.json));
    const actions = new Set(audit.json.data.map((record: { action: string }) => record.action));
    for (const action of [
      "user.access_updated",
      "store.created",
      "store.updated",
      "category.created",
      "product.moderated",
      "review.deleted",
      "coupon.created",
      "delivery_config.updated",
      "order.status_changed",
    ]) {
      assert.ok(actions.has(action), `missing audit action ${action}`);
    }
    assert.equal(await (await getAdminAuditModel()).countDocuments({ actorId: adminId }) > 0, true);
  });
});

after(async () => {
  try {
    const Order = await getOrderModel();
    const Payment = await getPaymentModel();
    const Review = await getReviewModel();
    const Coupon = await getCouponModel();
    const Redemption = await getCouponRedemptionModel();
    const Product = await getProductModel();
    const Category = await getCategoryModel();
    const Store = await getStoreModel();
    const Audit = await getAdminAuditModel();
    const Config = await getDeliveryConfigModel();

    await Payment.deleteMany({ _id: { $in: fixture.paymentIds } });
    await Order.deleteMany({ _id: { $in: fixture.orderIds } });
    await Redemption.deleteMany({ couponId: { $in: fixture.couponIds } });
    await Review.deleteMany({ _id: { $in: fixture.reviewIds } });
    await Coupon.deleteMany({ _id: { $in: fixture.couponIds } });
    await Product.deleteMany({ _id: { $in: fixture.productIds } });
    await Category.deleteMany({ _id: { $in: fixture.categoryIds } });
    await Store.deleteMany({ _id: { $in: fixture.storeIds } });
    await Audit.deleteMany({ actorId: { $in: userIds.map((id) => new ObjectId(id)) } });
    if (deliveryConfigTouched) {
      if (deliveryConfigBefore) {
        await Config.replaceOne({ key: "delivery" }, deliveryConfigBefore, { upsert: true });
      } else {
        await Config.deleteOne({ key: "delivery" });
      }
    }
    for (const email of emails) await cleanupEmail(email);

    assert.equal(await Order.countDocuments({ _id: { $in: fixture.orderIds } }), 0, "test orders leaked");
    assert.equal(await Payment.countDocuments({ _id: { $in: fixture.paymentIds } }), 0, "test payments leaked");
    assert.equal(await Review.countDocuments({ _id: { $in: fixture.reviewIds } }), 0, "test reviews leaked");
    assert.equal(await getDb().collection("user").countDocuments({ email: { $in: emails } }), 0, "test users leaked");
  } finally {
    if (server?.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDatabase();
  }
});

void managerId;
