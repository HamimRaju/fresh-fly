/**
 * Step 03 Phase 2 — live catalogue integration tests (real app + Atlas).
 * Covers: categories, stores (+manager assignment/ownership), products +
 * shop filter contract, manager product CRUD/bulk + inventory counters,
 * admin moderation, reviews + aggregates, delivery coverage.
 * All fixtures use unique emails/slugs and are deleted in `after`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

process.env.DELIVERY_COVERAGE_AREAS ??= "Dhaka,Uttara";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase2-${label}-${suffix}@example.com`;
const uniq = (base: string) => `${base}-${suffix}`;

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getReviewModel } = await import("../../src/modules/reviews/reviews.model.js");
const { getStockAdjustmentModel } = await import("../../src/modules/inventory/inventory.model.js");
const { getDeliveryConfigModel } = await import("../../src/modules/delivery/delivery-config.model.js");

let server: Server;
let baseUrl = "";
const testEmails: string[] = [];
const created = { categoryIds: [] as string[], storeIds: [] as string[], productIds: [] as string[] };

let adminCookie = "";
let customerCookie = "";
let customer2Cookie = "";
let managerACookie = "";
let managerBCookie = "";
let managerNoStoreCookie = "";
let cat1 = { id: "", slug: "" };
let cat2 = { id: "", slug: "" };
let storeA = { id: "", slug: "" };
let storeB = { id: "", slug: "" };
let storeC = { id: "", slug: "" };
let mgrAUserId = "";
let mgrBUserId = "";
let custUserId = "";
const P: Record<string, { id: string; slug: string }> = {};
let deliveryConfigBefore: Record<string, unknown> | null = null;

// (server startup is the first step of the fixture `before` below —
//  multiple root-level before hooks are not guaranteed sequential.)

function cookieFrom(res: Response): string {
  const set = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return set.map((c) => c.split(";")[0]).join("; ");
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
  const r = await req("POST", "/api/auth/sign-up/email", {
    body: { email, password: PASSWORD, name: `P2 ${label}` },
  });
  assert.ok(r.res.status >= 200 && r.res.status < 300, `signup ${label}: ${r.res.status}`);
  return { email, cookie: r.cookie, userId: String(r.json.user.id) };
}

async function signIn(email: string) {
  const r = await req("POST", "/api/auth/sign-in/email", { body: { email, password: PASSWORD } });
  assert.equal(r.res.status, 200);
  return r.cookie;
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

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  // Delivery coverage reads persisted config first (env is already parsed by
  // the test runner preload, so the process.env default above cannot seed it).
  // Seed the singleton doc this suite asserts against; restored in `after`.
  const DeliveryConfig = await getDeliveryConfigModel();
  deliveryConfigBefore = (await DeliveryConfig.findOne({ key: "delivery" }).lean()) as unknown as Record<string, unknown> | null;
  await DeliveryConfig.updateOne(
    { key: "delivery" },
    { $set: { coverageAreas: ["Dhaka", "Uttara"] } },
    { upsert: true },
  );

  // Users + role fixtures (promoted via production trusted writer).
  const admin = await signUp("admin");
  await assignUserRole(admin.userId, "admin", null);
  adminCookie = await signIn(admin.email);

  const mgrA = await signUp("mgr-a");
  mgrAUserId = mgrA.userId;
  await assignUserRole(mgrA.userId, "store_manager", null);

  const mgrB = await signUp("mgr-b");
  mgrBUserId = mgrB.userId;
  await assignUserRole(mgrB.userId, "store_manager", null);

  const mgrNone = await signUp("mgr-none");
  await assignUserRole(mgrNone.userId, "store_manager", null);
  managerNoStoreCookie = await signIn(mgrNone.email);

  const cust = await signUp("cust");
  custUserId = cust.userId;
  customerCookie = cust.cookie;
  const cust2 = await signUp("cust2");
  customer2Cookie = cust2.cookie;

  // Categories (admin).
  const c1 = await req("POST", "/api/v1/admin/categories", {
    cookie: adminCookie,
    body: { name: uniq("Fresh Vegetables") },
  });
  assert.equal(c1.res.status, 201, JSON.stringify(c1.json));
  cat1 = { id: c1.json.data.id, slug: c1.json.data.slug };
  created.categoryIds.push(cat1.id);

  const c2 = await req("POST", "/api/v1/admin/categories", {
    cookie: adminCookie,
    body: { name: uniq("Dairy") },
  });
  assert.equal(c2.res.status, 201);
  cat2 = { id: c2.json.data.id, slug: c2.json.data.slug };
  created.categoryIds.push(cat2.id);

  // Stores (admin creates → assigns managers → verifies).
  async function makeStore(label: string) {
    const r = await req("POST", "/api/v1/admin/stores", {
      cookie: adminCookie,
      body: { name: uniq(label), address: { area: "Dhaka" } },
    });
    assert.equal(r.res.status, 201, JSON.stringify(r.json));
    created.storeIds.push(r.json.data.id);
    return { id: r.json.data.id as string, slug: r.json.data.slug as string };
  }
  storeA = await makeStore("Alpha Store");
  storeB = await makeStore("Beta Store");
  storeC = await makeStore("Gamma Store");

  const assignA = await req("PATCH", `/api/v1/admin/stores/${storeA.id}`, {
    cookie: adminCookie,
    body: { managerId: mgrAUserId, status: "verified" },
  });
  assert.equal(assignA.res.status, 200, JSON.stringify(assignA.json));
  const assignB = await req("PATCH", `/api/v1/admin/stores/${storeB.id}`, {
    cookie: adminCookie,
    body: { managerId: mgrBUserId, status: "verified" },
  });
  assert.equal(assignB.res.status, 200);

  managerACookie = await signIn((await userDoc(emailFor("mgr-a")))!.email as string);
  managerBCookie = await signIn((await userDoc(emailFor("mgr-b")))!.email as string);
});

async function createProduct(
  label: string,
  cookie: string,
  body: Record<string, unknown>,
): Promise<{ id: string; slug: string }> {
  const r = await req("POST", "/api/v1/store-manager/products", { cookie, body });
  assert.equal(r.res.status, 201, `${label}: ${JSON.stringify(r.json)}`);
  created.productIds.push(r.json.data.id);
  const out = { id: r.json.data.id as string, slug: r.json.data.slug as string };
  P[label] = out;
  return out;
}

describe("manager product creation + ownership", () => {
  it("manager creates products in own store only (server-set storeId)", async () => {
    const p1 = await createProduct("p1", managerACookie, {
      name: uniq("Alpha Tomato"), unit: "1kg", pricePoisha: 10000, compareAtPoisha: 20000,
      categoryId: cat1.id, stockQty: 10, status: "active", description: "fresh red tomato",
    });
    await createProduct("p2", managerACookie, {
      name: uniq("Beta Milk"), unit: "1L", pricePoisha: 5000, categoryId: cat2.id, stockQty: 0, status: "active",
    });
    await createProduct("p3", managerACookie, {
      name: uniq("Gamma Egg"), unit: "12pcs", pricePoisha: 8000, compareAtPoisha: 10000,
      categoryId: cat2.id, stockQty: 5, status: "draft",
    });
    await createProduct("p4", managerBCookie, {
      name: uniq("Delta Tomato"), unit: "1kg", pricePoisha: 3000, compareAtPoisha: 6000,
      categoryId: cat1.id, stockQty: 7, status: "active", description: "tomato from beta store",
    });
    assert.equal(p1.slug.startsWith("alpha-tomato"), true);
    const list = await req("GET", "/api/v1/store-manager/products", { cookie: managerACookie });
    assert.equal(list.res.status, 200);
    assert.equal(list.json.data.length, 3);
    assert.ok(list.json.data.every((d: any) => d.storeId === storeA.id));
  });

  it("manager without a store assignment is forbidden (403)", async () => {
    const own = await req("GET", "/api/v1/store-manager/store", { cookie: managerNoStoreCookie });
    assert.equal(own.res.status, 403);
    const create = await req("POST", "/api/v1/store-manager/products", {
      cookie: managerNoStoreCookie,
      body: { name: uniq("Nope"), unit: "x", pricePoisha: 100, categoryId: cat1.id },
    });
    assert.equal(create.res.status, 403);
  });

  it("create rejects storeId injection, bad category, bad money (400 strict)", async () => {
    const base = { name: uniq("Inject"), unit: "x", pricePoisha: 100, categoryId: cat1.id };
    assert.equal((await req("POST", "/api/v1/store-manager/products", { cookie: managerACookie, body: { ...base, storeId: storeB.id } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/store-manager/products", { cookie: managerACookie, body: { ...base, categoryId: "000000000000000000000000" } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/store-manager/products", { cookie: managerACookie, body: { ...base, pricePoisha: 0 } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/store-manager/products", { cookie: managerACookie, body: { ...base, compareAtPoisha: 50 } })).res.status, 400);
  });

  it("customer/anonymous cannot use manager product routes", async () => {
    assert.equal((await req("GET", "/api/v1/store-manager/products", { cookie: customerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/products")).res.status, 401);
  });

  it("cross-store PATCH/DELETE by id → 404 and product unchanged (ownership gate)", async () => {
    const patch = await req("PATCH", `/api/v1/store-manager/products/${P.p1!.id}`, {
      cookie: managerBCookie,
      body: { pricePoisha: 1 },
    });
    assert.equal(patch.res.status, 404);
    const del = await req("DELETE", `/api/v1/store-manager/products/${P.p1!.id}`, { cookie: managerBCookie });
    assert.equal(del.res.status, 404);
    const detail = await req("GET", `/api/v1/products/${P.p1!.slug}`);
    assert.equal(detail.res.status, 200);
    assert.equal(detail.json.data.pricePoisha, 10000);
  });

  it("stockQty below reservedQty is rejected (400)", async () => {
    const Product = await getProductModel();
    await Product.findByIdAndUpdate(P.p1!.id, { $set: { reservedQty: 3 } });
    const r = await req("PATCH", `/api/v1/store-manager/products/${P.p1!.id}`, {
      cookie: managerACookie,
      body: { stockQty: 2 },
    });
    assert.equal(r.res.status, 400);
    await Product.findByIdAndUpdate(P.p1!.id, { $set: { reservedQty: 0 } });
  });

  it("bulk update is all-or-nothing (other-store item → 403, nothing changed)", async () => {
    const ok = await req("PATCH", "/api/v1/store-manager/products/bulk", {
      cookie: managerACookie,
      body: { items: [{ id: P.p1!.id, pricePoisha: 11000 }, { id: P.p2!.id, status: "active" }] },
    });
    assert.equal(ok.res.status, 200, JSON.stringify(ok.json));
    const stock = await req("POST", `/api/v1/store-manager/inventory/${P.p2!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: 4, reason: "Initial delivery received" },
    });
    assert.equal(stock.res.status, 201, JSON.stringify(stock.json));
    const bad = await req("PATCH", "/api/v1/store-manager/products/bulk", {
      cookie: managerACookie,
      body: { items: [{ id: P.p1!.id, pricePoisha: 1 }, { id: P.p4!.id, pricePoisha: 1 }] },
    });
    assert.equal(bad.res.status, 403);
    const detail = await req("GET", `/api/v1/products/${P.p1!.slug}`);
    assert.equal(detail.json.data.pricePoisha, 11000, "failed bulk must not partially apply");
  });
});

describe("public shop contract", () => {
  const slugs = (json: any) => json.data.map((d: any) => d.slug);

  it("lists active products from non-suspended stores with meta", async () => {
    const r = await req("GET", `/api/v1/products?stores=${storeA.slug},${storeB.slug}`);
    assert.equal(r.res.status, 200);
    assert.equal(r.json.meta.total, 3);
    assert.deepEqual(new Set(slugs(r.json)), new Set([P.p1!.slug, P.p2!.slug, P.p4!.slug]));
  });

  it("q, category (slug and id), min/max, sale, stores filters behave per contract", async () => {
    const byQ = await req("GET", `/api/v1/products?q=tomato&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(new Set(slugs(byQ.json)), new Set([P.p1!.slug, P.p4!.slug]));
    const byCatSlug = await req("GET", `/api/v1/products?category=${cat1.slug}&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(new Set(slugs(byCatSlug.json)), new Set([P.p1!.slug, P.p4!.slug]));
    const byCatId = await req("GET", `/api/v1/products?category=${cat2.id}`);
    assert.deepEqual(slugs(byCatId.json), [P.p2!.slug]);
    const byPrice = await req("GET", `/api/v1/products?min=4000&max=9000&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(slugs(byPrice.json), [P.p2!.slug]);
    const sale = await req("GET", `/api/v1/products?sale=1&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(new Set(slugs(sale.json)), new Set([P.p1!.slug, P.p4!.slug]));
    const byStore = await req("GET", `/api/v1/products?stores=${storeA.slug}`);
    assert.deepEqual(new Set(slugs(byStore.json)), new Set([P.p1!.slug, P.p2!.slug]));
  });

  it("sorts: price-asc, price-desc, discount, newest; invalid sort/min-max → 400", async () => {
    const asc = await req("GET", `/api/v1/products?sort=price-asc&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(slugs(asc.json), [P.p4!.slug, P.p2!.slug, P.p1!.slug]);
    const desc = await req("GET", `/api/v1/products?sort=price-desc&stores=${storeA.slug},${storeB.slug}`);
    assert.deepEqual(slugs(desc.json), [P.p1!.slug, P.p2!.slug, P.p4!.slug]);
    const discount = await req("GET", `/api/v1/products?sort=discount&stores=${storeA.slug},${storeB.slug}`);
    const top2 = new Set(slugs(discount.json).slice(0, 2));
    assert.deepEqual(top2, new Set([P.p1!.slug, P.p4!.slug]));
    assert.equal(slugs(discount.json)[2], P.p2!.slug);
    const newest = await req("GET", `/api/v1/products?sort=newest&stores=${storeA.slug},${storeB.slug}`);
    assert.equal(slugs(newest.json)[0], P.p4!.slug);
    assert.equal((await req("GET", "/api/v1/products?sort=cheapest")).res.status, 400);
    assert.equal((await req("GET", "/api/v1/products?min=9000&max=100")).res.status, 400);
  });

  it("pagination meta is correct", async () => {
    const page2 = await req("GET", `/api/v1/products?limit=2&page=2&stores=${storeA.slug},${storeB.slug}`);
    assert.equal(page2.json.meta.total, 3);
    assert.equal(page2.json.meta.totalPages, 2);
    assert.equal(page2.json.data.length, 1);
  });

  it("detail by slug includes store summary, availability, related ids; unknown → 404 envelope", async () => {
    const r = await req("GET", `/api/v1/products/${P.p1!.slug}`);
    assert.equal(r.res.status, 200);
    assert.equal(r.json.data.storeSlug, storeA.slug);
    assert.equal(r.json.data.currency, "BDT");
    assert.equal(r.json.data.availableQty, 10);
    assert.equal(r.json.data.inStock, true);
    assert.ok(r.json.data.relatedIds.includes(P.p4!.id));
    const missing = await req("GET", "/api/v1/products/does-not-exist-zzz");
    assert.equal(missing.res.status, 404);
    assert.equal(missing.json.error.code, "NOT_FOUND");
    const draft = await req("GET", `/api/v1/products/${P.p3!.slug}`);
    assert.equal(draft.res.status, 404);
  });

  it("out-of-stock active product stays listed with inStock=false", async () => {
    const r = await req("GET", `/api/v1/products/${P.p2!.slug}`);
    assert.equal(r.json.data.availableQty, 4); // bulk-set stockQty 4
    assert.equal(r.json.data.inStock, true);
    const directStockWrite = await req("PATCH", `/api/v1/store-manager/products/${P.p2!.id}`, {
      cookie: managerACookie,
      body: { stockQty: 0 },
    });
    assert.equal(directStockWrite.res.status, 400, "stock changes must use the audited inventory endpoint");
    const adjustment = await req("POST", `/api/v1/store-manager/inventory/${P.p2!.id}/adjustments`, {
      cookie: managerACookie,
      body: { delta: -4, reason: "Out-of-stock test" },
    });
    assert.equal(adjustment.res.status, 201);
    const after = await req("GET", `/api/v1/products/${P.p2!.slug}`);
    assert.equal(after.json.data.inStock, false);
  });
});

describe("reviews", () => {
  it("customer creates review; aggregates update; duplicate → 409; gates enforced", async () => {
    assert.equal((await req("POST", `/api/v1/products/${P.p1!.slug}/reviews`, { body: { rating: 5 } })).res.status, 401);
    assert.equal((await req("POST", `/api/v1/products/${P.p1!.slug}/reviews`, { cookie: managerACookie, body: { rating: 5 } })).res.status, 403);
    assert.equal((await req("POST", `/api/v1/products/${P.p1!.slug}/reviews`, { cookie: customerCookie, body: { rating: 6 } })).res.status, 400);

    const r1 = await req("POST", `/api/v1/products/${P.p1!.slug}/reviews`, {
      cookie: customerCookie,
      body: { rating: 5, comment: "Great" },
    });
    assert.equal(r1.res.status, 201, JSON.stringify(r1.json));
    assert.equal(r1.json.data.verifiedPurchase, false);

    const dup = await req("POST", `/api/v1/products/${P.p1!.slug}/reviews`, {
      cookie: customerCookie,
      body: { rating: 4 },
    });
    assert.equal(dup.res.status, 409);

    const r2 = await req("POST", `/api/v1/products/${P.p1!.id}/reviews`, {
      cookie: customer2Cookie,
      body: { rating: 3 },
    });
    assert.equal(r2.res.status, 201);

    const detail = await req("GET", `/api/v1/products/${P.p1!.slug}`);
    assert.equal(detail.json.data.reviewCount, 2);
    assert.equal(detail.json.data.ratingAvg, 4);

    const list = await req("GET", `/api/v1/products/${P.p1!.slug}/reviews`);
    assert.equal(list.json.meta.total, 2);
  });
});

describe("admin moderation + categories/stores admin", () => {
  it("admin archives a product (disappears publicly); customer PATCH → 403", async () => {
    assert.equal((await req("PATCH", `/api/v1/admin/products/${P.p2!.id}`, { cookie: customerCookie, body: { status: "archived" } })).res.status, 403);
    const r = await req("PATCH", `/api/v1/admin/products/${P.p2!.id}`, { cookie: adminCookie, body: { status: "archived" } });
    assert.equal(r.res.status, 200);
    assert.equal((await req("GET", `/api/v1/products/${P.p2!.slug}`)).res.status, 404);
    const drafts = await req("GET", "/api/v1/admin/products?status=draft", { cookie: adminCookie });
    assert.ok(drafts.json.data.some((d: any) => d.slug === P.p3!.slug));
  });

  it("categories: slug dedupe, deactivate hides publicly, delete guards referenced category", async () => {
    const dup = await req("POST", "/api/v1/admin/categories", { cookie: adminCookie, body: { name: uniq("Fresh Vegetables") } });
    assert.equal(dup.res.status, 201);
    assert.equal(dup.json.data.slug, `${cat1.slug}-2`);
    created.categoryIds.push(dup.json.data.id);

    const delReferenced = await req("DELETE", `/api/v1/admin/categories/${cat1.id}`, { cookie: adminCookie });
    assert.equal(delReferenced.res.status, 409);

    const delFree = await req("DELETE", `/api/v1/admin/categories/${dup.json.data.id}`, { cookie: adminCookie });
    assert.equal(delFree.res.status, 200);

    const off = await req("PATCH", `/api/v1/admin/categories/${cat2.id}`, { cookie: adminCookie, body: { isActive: false } });
    assert.equal(off.res.status, 200);
    const pub = await req("GET", "/api/v1/categories");
    assert.ok(pub.json.data.some((d: any) => d.slug === cat1.slug));
    assert.ok(!pub.json.data.some((d: any) => d.slug === cat2.slug));
    await req("PATCH", `/api/v1/admin/categories/${cat2.id}`, { cookie: adminCookie, body: { isActive: true } });
  });

  it("stores: public list verified-only; assignment requires store_manager role; invalid transition → 409", async () => {
    const pub = await req("GET", "/api/v1/stores");
    assert.ok(pub.json.data.some((d: any) => d.slug === storeA.slug));
    assert.ok(!pub.json.data.some((d: any) => d.slug === storeC.slug), "pending store hidden publicly");

    const badAssign = await req("PATCH", `/api/v1/admin/stores/${storeC.id}`, {
      cookie: adminCookie,
      body: { managerId: custUserId },
    });
    assert.equal(badAssign.res.status, 409);

    const verify = await req("PATCH", `/api/v1/admin/stores/${storeC.id}`, { cookie: adminCookie, body: { status: "verified" } });
    assert.equal(verify.res.status, 200);
    const invalid = await req("PATCH", `/api/v1/admin/stores/${storeC.id}`, { cookie: adminCookie, body: { status: "pending" } });
    assert.equal(invalid.res.status, 409);

    // Manager edits own store profile; cannot touch status (strict schema).
    const ownA = await req("GET", "/api/v1/store-manager/store", { cookie: managerACookie });
    const ownB = await req("GET", "/api/v1/store-manager/store", { cookie: managerBCookie });
    assert.equal(ownA.json.data.id, storeA.id);
    assert.equal(ownB.json.data.id, storeB.id);
    assert.equal((await req("GET", `/api/v1/store-manager/store?storeId=${storeB.id}`, { cookie: managerACookie })).res.status, 400);
    const own = await req("PUT", "/api/v1/store-manager/store", { cookie: managerACookie, body: { hours: "9-9" } });
    assert.equal(own.res.status, 200);
    assert.equal(own.json.data.hours, "9-9");
    const escalate = await req("PUT", "/api/v1/store-manager/store", { cookie: managerACookie, body: { status: "suspended" } });
    assert.equal(escalate.res.status, 400);
    const ownershipTamper = await req("PUT", "/api/v1/store-manager/store", {
      cookie: managerACookie,
      body: { storeId: storeB.id, name: "Foreign store" },
    });
    assert.equal(ownershipTamper.res.status, 400);
  });

  it("suspended store's products disappear from public catalogue", async () => {
    const r = await req("PATCH", `/api/v1/admin/stores/${storeB.id}`, { cookie: adminCookie, body: { status: "suspended" } });
    assert.equal(r.res.status, 200);
    assert.equal((await req("GET", `/api/v1/products/${P.p4!.slug}`)).res.status, 404);
    const list = await req("GET", `/api/v1/products?stores=${storeA.slug},${storeB.slug}`);
    assert.ok(!list.json.data.some((d: any) => d.slug === P.p4!.slug));
  });
});

describe("delivery coverage", () => {
  it("covered/uncovered/missing-param behave", async () => {
    const hit = await req("GET", "/api/v1/delivery/coverage?address=House%2012%2C%20Uttara%2C%20Dhaka");
    assert.equal(hit.res.status, 200);
    assert.equal(hit.json.data.covered, true);
    assert.equal(hit.json.data.configured, true);
    const miss = await req("GET", "/api/v1/delivery/coverage?address=Sylhet");
    assert.equal(miss.json.data.covered, false);
    assert.equal((await req("GET", "/api/v1/delivery/coverage")).res.status, 400);
  });
});

after(async () => {
  const Review = await getReviewModel();
  const StockAdjustment = await getStockAdjustmentModel();
  const Product = await getProductModel();
  const Category = await getCategoryModel();
  const Store = await getStoreModel();
  await Review.deleteMany({ productId: { $in: created.productIds } });
  await StockAdjustment.deleteMany({ productId: { $in: created.productIds } });
  await Product.deleteMany({ _id: { $in: created.productIds } });
  await Category.deleteMany({ _id: { $in: created.categoryIds } });
  await Store.deleteMany({ _id: { $in: created.storeIds } });
  const DeliveryConfig = await getDeliveryConfigModel();
  if (deliveryConfigBefore) {
    await DeliveryConfig.replaceOne({ key: "delivery" }, deliveryConfigBefore, { upsert: true });
  } else {
    await DeliveryConfig.deleteOne({ key: "delivery" });
  }
  for (const email of testEmails) await cleanupEmail(email);
  const leakedUsers = await getDb().collection("user").countDocuments({ email: { $in: testEmails } });
  const leakedProducts = await Product.countDocuments({ _id: { $in: created.productIds } });
  assert.equal(leakedUsers, 0, "test users leaked");
  assert.equal(leakedProducts, 0, "test products leaked");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});
void mgrAUserId;
void mgrBUserId;
