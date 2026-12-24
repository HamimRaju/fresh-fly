/**
 * Step 03 Phase 3 — live cart/wishlist/coupon integration tests (real app + Atlas).
 * Coupon *redemption* (consumption) is exercised through the production
 * transactional service `tryRedeemCoupon` — the path Phase 4 order placement
 * will call — including concurrent attempts. HTTP apply/validate never consume.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase3-${label}-${suffix}@example.com`;
const uniq = (base: string) => `${base}-${suffix}`;

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getCartModel } = await import("../../src/modules/cart/cart.model.js");
const { getWishlistModel } = await import("../../src/modules/wishlist/wishlist.model.js");
const { getCouponModel, getCouponRedemptionModel } = await import("../../src/modules/coupons/coupons.model.js");
const { tryRedeemCoupon } = await import("../../src/modules/coupons/coupons.service.js");

let server: Server;
let baseUrl = "";
const testEmails: string[] = [];
const created = { categoryIds: [] as string[], storeIds: [] as string[], productIds: [] as string[], couponIds: [] as string[] };

let adminCookie = "";
let managerCookie = "";
const custCookie: Record<string, string> = {};
const custId: Record<string, string> = {};
let catId = "";
let storeAId = "";
let storeBId = "";
const P: Record<string, { id: string; slug: string }> = {};
const coupons: Record<string, string> = {}; // label -> code

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  async function signUp(label: string) {
    const email = emailFor(label);
    testEmails.push(email);
    const r = await req("POST", "/api/auth/sign-up/email", { body: { email, password: PASSWORD, name: `P3 ${label}` } });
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

  for (const label of ["a", "b", "c", "d", "e"]) {
    const c = await signUp(`cust-${label}`);
    custCookie[label] = c.cookie;
    custId[label] = c.userId;
  }

  const cat = await req("POST", "/api/v1/admin/categories", { cookie: adminCookie, body: { name: uniq("Grocery") } });
  assert.equal(cat.res.status, 201);
  catId = cat.json.data.id;
  created.categoryIds.push(catId);

  async function makeStore(label: string, managerId?: string) {
    const s = await req("POST", "/api/v1/admin/stores", { cookie: adminCookie, body: { name: uniq(label) } });
    assert.equal(s.res.status, 201);
    created.storeIds.push(s.json.data.id);
    const patch: Record<string, unknown> = { status: "verified" };
    if (managerId) patch.managerId = managerId;
    const u = await req("PATCH", `/api/v1/admin/stores/${s.json.data.id}`, { cookie: adminCookie, body: patch });
    assert.equal(u.res.status, 200, JSON.stringify(u.json));
    return s.json.data.id as string;
  }
  storeAId = await makeStore("Cart Store A", mgr.userId);
  storeBId = await makeStore("Cart Store B");
  managerCookie = await signIn(mgr.email);

  async function product(label: string, body: Record<string, unknown>) {
    const r = await req("POST", "/api/v1/store-manager/products", { cookie: managerCookie, body: { categoryId: catId, ...body } });
    assert.equal(r.res.status, 201, `${label}: ${JSON.stringify(r.json)}`);
    created.productIds.push(r.json.data.id);
    P[label] = { id: r.json.data.id, slug: r.json.data.slug };
    return P[label]!;
  }
  await product("p1", { name: uniq("Tomato"), unit: "1kg", pricePoisha: 10000, stockQty: 10, status: "active" });
  await product("p2", { name: uniq("Milk"), unit: "1L", pricePoisha: 5000, stockQty: 3, status: "active" });
  await product("p3", { name: uniq("OddPrice"), unit: "pc", pricePoisha: 9999, stockQty: 5, status: "active" });
  await product("pOut", { name: uniq("SoldOut"), unit: "pc", pricePoisha: 1000, stockQty: 0, status: "active" });
  await product("pDraft", { name: uniq("Drafty"), unit: "pc", pricePoisha: 1000, stockQty: 5, status: "draft" });
  await product("pArch", { name: uniq("Archivy"), unit: "pc", pricePoisha: 1000, stockQty: 5, status: "active" });
  const arch = await req("DELETE", `/api/v1/store-manager/products/${P.pArch!.id}`, { cookie: managerCookie });
  assert.equal(arch.res.status, 200);

  // Suspended-store fixture: product in store B, created as-is via direct
  // admin-verified store + manager-less product inserted through manager A
  // would scope to A — instead move a copy: create in A then flip storeId
  // is forbidden territory; simplest: create dedicated product via DB model.
  const Product = await getProductModel();
  const ps = await Product.create({
    name: uniq("SuspendedProd"), slug: uniq("suspended-prod").toLowerCase().replace(/[^a-z0-9-]/g, "-"),
    unit: "pc", pricePoisha: 1000, categoryId: catId, storeId: storeBId, stockQty: 5, status: "active",
  });
  created.productIds.push(String(ps._id));
  P.pSusp = { id: String(ps._id), slug: ps.slug };

  async function coupon(label: string, body: Record<string, unknown>) {
    const code = uniq(label).replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 30);
    const r = await req("POST", "/api/v1/admin/coupons", { cookie: adminCookie, body: { code, ...body } });
    assert.equal(r.res.status, 201, `${label}: ${JSON.stringify(r.json)}`);
    created.couponIds.push(r.json.data.id);
    coupons[label] = r.json.data.code;
    return r.json.data.code as string;
  }
  await coupon("FIXED500", { type: "fixed", valuePoisha: 500 });
  await coupon("PCT10", { type: "percent", valuePercent: 10 });
  await coupon("PCT10CAP", { type: "percent", valuePercent: 50, maxDiscountPoisha: 1000 });
  await coupon("MIN300", { type: "fixed", valuePoisha: 100, minSubtotalPoisha: 30000 });
  await coupon("EXPIRED1", { type: "fixed", valuePoisha: 100, endsAt: "2020-01-01T00:00:00.000Z" });
  await coupon("INACTIVE1", { type: "fixed", valuePoisha: 100, isActive: false });
  await coupon("LIMIT1", { type: "fixed", valuePoisha: 100, usageLimit: 1 });
  await coupon("PERUSER1", { type: "fixed", valuePoisha: 100, usageLimit: 10, perUserLimit: 1 });
  await coupon("RACE3", { type: "fixed", valuePoisha: 100, usageLimit: 3 });
  await coupon("ROLLBACK1", { type: "fixed", valuePoisha: 100, usageLimit: 5, minSubtotalPoisha: 100000 });
});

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

describe("cart basics + server pricing", () => {
  it("empty cart retrieves with zero totals and null delivery fee (never invented)", async () => {
    const r = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.equal(r.res.status, 200);
    assert.equal(r.json.data.subtotalPoisha, 0);
    assert.equal(r.json.data.totalPoisha, 0);
    assert.equal(r.json.data.deliveryFeePoisha, null);
    assert.equal(r.json.data.coupon, null);
    assert.deepEqual(r.json.data.lines, []);
  });

  it("add items; subtotal/total computed server-side in poisha", async () => {
    const r1 = await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.p1!.id, quantity: 2 } });
    assert.equal(r1.res.status, 201, JSON.stringify(r1.json));
    assert.equal(r1.json.data.subtotalPoisha, 20000);
    const r2 = await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.p2!.id, quantity: 1 } });
    assert.equal(r2.json.data.subtotalPoisha, 25000);
    assert.equal(r2.json.data.totalPoisha, 25000);
    assert.equal(r2.json.data.itemCount, 3);
    const line = r2.json.data.lines.find((l: any) => l.productId === P.p1!.id);
    assert.equal(line.pricePoisha, 10000);
    assert.equal(line.lineSubtotalPoisha, 20000);
  });

  it("price tampering is rejected (400 strict) and stock cap enforced (409)", async () => {
    const tamper = await req("POST", "/api/v1/cart/items", {
      cookie: A(),
      body: { productId: P.p1!.id, quantity: 1, pricePoisha: 1 },
    });
    assert.equal(tamper.res.status, 400);
    const over = await req("POST", "/api/v1/cart/items", {
      cookie: A(),
      body: { productId: P.p2!.id, quantity: 3 },
    });
    assert.equal(over.res.status, 409);
    assert.equal(over.json.error.code, "CONFLICT");
    const cart = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.equal(cart.json.data.subtotalPoisha, 25000, "rejected adds must not mutate");
  });

  it("update quantity, quantity=0 removes, remove endpoint works", async () => {
    const up = await req("PATCH", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A(), body: { quantity: 2 } });
    assert.equal(up.res.status, 200);
    assert.equal(up.json.data.subtotalPoisha, 30000);
    assert.equal((await req("PATCH", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A(), body: { quantity: 99 } })).res.status, 409);
    const zero = await req("PATCH", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A(), body: { quantity: 0 } });
    assert.equal(zero.json.data.subtotalPoisha, 20000);
    await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.p2!.id, quantity: 1 } });
    const del = await req("DELETE", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A() });
    assert.equal(del.res.status, 200);
    assert.equal(del.json.data.lines.length, 1);
    assert.equal((await req("DELETE", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A() })).res.status, 404);
    await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.p2!.id, quantity: 1 } });
  });
});

describe("coupons: apply/preview (never consumes)", () => {
  it("fixed discount applies; validate previews without consuming or applying", async () => {
    const applied = await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: coupons.FIXED500 } });
    assert.equal(applied.res.status, 200, JSON.stringify(applied.json));
    assert.equal(applied.json.data.discountPoisha, 500);
    assert.equal(applied.json.data.totalPoisha, 24500);
    assert.equal(applied.json.data.coupon.applied, true);

    const preview = await req("POST", "/api/v1/coupons/validate", { cookie: A(), body: { code: coupons.PCT10 } });
    assert.equal(preview.res.status, 200);
    assert.equal(preview.json.data.discountPoisha, 2500);

    const cart = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.equal(cart.json.data.coupon.code, coupons.FIXED500, "preview must not replace applied coupon");

    const Redemption = await getCouponRedemptionModel();
    const Coupon = await getCouponModel();
    const c = await Coupon.findOne({ code: coupons.FIXED500 }).lean();
    assert.equal(await Redemption.countDocuments({ couponId: c!._id }), 0, "apply/preview must never redeem");
    assert.equal(c!.usedCount, 0);
    await req("DELETE", "/api/v1/cart/coupon", { cookie: A() });
  });

  it("percent with cap; minimum-order validation; dynamic invalidation after cart shrinks", async () => {
    const capped = await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: coupons.PCT10CAP } });
    assert.equal(capped.json.data.discountPoisha, 1000);
    assert.equal(capped.json.data.totalPoisha, 24000);
    await req("DELETE", "/api/v1/cart/coupon", { cookie: A() });

    assert.equal((await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: coupons.MIN300 } })).res.status, 400);
    // Grow cart to exactly 30000 → minimum met.
    await req("PATCH", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A(), body: { quantity: 2 } });
    const applied = await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: coupons.MIN300 } });
    assert.equal(applied.res.status, 200);
    assert.equal(applied.json.data.discountPoisha, 100);
    // Shrink below minimum → coupon stays stored but no longer applies.
    await req("PATCH", `/api/v1/cart/items/${P.p2!.id}`, { cookie: A(), body: { quantity: 1 } });
    const cart = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.equal(cart.json.data.discountPoisha, 0);
    assert.equal(cart.json.data.coupon.applied, false);
    assert.equal(cart.json.data.coupon.reason, "below_minimum");
    await req("DELETE", "/api/v1/cart/coupon", { cookie: A() });
  });

  it("expired/inactive/unknown coupons rejected; tampered validate body 400", async () => {
    assert.equal((await req("POST", "/api/v1/coupons/validate", { cookie: A(), body: { code: coupons.EXPIRED1 } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/coupons/validate", { cookie: A(), body: { code: coupons.INACTIVE1 } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/coupons/validate", { cookie: A(), body: { code: "NOSUCHCODE999" } })).res.status, 404);
    assert.equal((await req("POST", "/api/v1/coupons/validate", { cookie: A(), body: { code: coupons.PCT10, discountPoisha: 1 } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: "nosuch999" } })).res.status, 404);
  });
});

describe("unavailable products + cross-customer isolation", () => {
  it("draft/archived/out-of-stock/malformed/unknown products rejected on add", async () => {
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.pDraft!.id, quantity: 1 } })).res.status, 409);
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.pArch!.id, quantity: 1 } })).res.status, 409);
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.pOut!.id, quantity: 1 } })).res.status, 409);
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: "not-an-id", quantity: 1 } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: "000000000000000000000000", quantity: 1 } })).res.status, 404);
  });

  it("another customer's cart is unreachable (404 on foreign items, own cart unaffected)", async () => {
    const bAdd = await req("POST", "/api/v1/cart/items", { cookie: custCookie.b!, body: { productId: P.p2!.id, quantity: 1 } });
    assert.equal(bAdd.res.status, 201);
    assert.equal(bAdd.json.data.subtotalPoisha, 5000);
    // B cannot patch/remove A's P1 line (not in B's cart).
    assert.equal((await req("PATCH", `/api/v1/cart/items/${P.p1!.id}`, { cookie: custCookie.b!, body: { quantity: 1 } })).res.status, 404);
    assert.equal((await req("DELETE", `/api/v1/cart/items/${P.p1!.id}`, { cookie: custCookie.b! })).res.status, 404);
    const aCart = await req("GET", "/api/v1/cart", { cookie: A() });
    assert.equal(aCart.json.data.subtotalPoisha, 25000);
    // Unauthenticated + wrong role gates.
    assert.equal((await req("GET", "/api/v1/cart")).res.status, 401);
    assert.equal((await req("GET", "/api/v1/cart", { cookie: managerCookie })).res.status, 403);
  });

  it("guest merge sums and caps at stock with conflict report", async () => {
    const merged = await req("POST", "/api/v1/cart/merge", {
      cookie: custCookie.b!,
      body: { items: [{ productId: P.p1!.id, quantity: 99 }, { productId: P.pDraft!.id, quantity: 1 }] },
    });
    assert.equal(merged.res.status, 200, JSON.stringify(merged.json));
    const capped = merged.json.data.conflicts.find((c: any) => c.productId === P.p1!.id);
    assert.equal(capped.reason, "capped_at_stock");
    assert.equal(capped.appliedQuantity, 10);
    const draft = merged.json.data.conflicts.find((c: any) => c.productId === P.pDraft!.id);
    assert.equal(draft.reason, "unavailable");
    assert.equal(draft.appliedQuantity, 0);
    const line = merged.json.data.cart.lines.find((l: any) => l.productId === P.p1!.id);
    assert.equal(line.quantity, 10);
  });
});

describe("wishlist", () => {
  it("idempotent add, out-of-stock retained, suspended-store flagged, gates enforced", async () => {
    assert.equal((await req("GET", "/api/v1/wishlist")).res.status, 401);
    assert.equal((await req("GET", "/api/v1/wishlist", { cookie: managerCookie })).res.status, 403);
    const add = await req("POST", `/api/v1/wishlist/${P.p1!.id}`, { cookie: A() });
    assert.equal(add.res.status, 201);
    const again = await req("POST", `/api/v1/wishlist/${P.p1!.id}`, { cookie: A() });
    assert.equal(again.json.data.length, 1);
    await req("POST", `/api/v1/wishlist/${P.pOut!.id}`, { cookie: A() });
    const list = await req("GET", "/api/v1/wishlist", { cookie: A() });
    assert.equal(list.json.data.length, 2);
    assert.equal(list.json.data.find((i: any) => i.productId === P.pOut!.id).inStock, false);
    assert.equal((await req("POST", "/api/v1/wishlist/not-an-id", { cookie: A() })).res.status, 400);
    await req("POST", `/api/v1/wishlist/${P.pSusp!.id}`, { cookie: A() });
    const sus = await req("PATCH", `/api/v1/admin/stores/${storeBId}`, { cookie: adminCookie, body: { status: "suspended" } });
    assert.equal(sus.res.status, 200);
    const flagged = await req("GET", "/api/v1/wishlist", { cookie: A() });
    assert.equal(flagged.json.data.find((i: any) => i.productId === P.pSusp!.id).unavailableReason, "store_suspended");
    assert.equal((await req("POST", "/api/v1/cart/items", { cookie: A(), body: { productId: P.pSusp!.id, quantity: 1 } })).res.status, 409);
    const rm = await req("DELETE", `/api/v1/wishlist/${P.pOut!.id}`, { cookie: A() });
    assert.equal(rm.json.data.length, 2);
  });
});

describe("coupon redemption limits + concurrency (transactional service)", () => {
  const redeem = (code: string, userKey: string, eligible = 25000) =>
    tryRedeemCoupon({ code, userId: custId[userKey]!, subtotalPoisha: eligible, eligibleSubtotalPoisha: eligible });

  it("global usage limit=1: first redeem wins, second conflicts", async () => {
    const first = await redeem(coupons.LIMIT1!, "a");
    assert.equal(first.discountPoisha, 100);
    await assert.rejects(() => redeem(coupons.LIMIT1!, "b"), /usage limit/i);
  });

  it("per-user limit=1: same user second redeem conflicts, other user succeeds", async () => {
    await redeem(coupons.PERUSER1!, "a");
    await assert.rejects(() => redeem(coupons.PERUSER1!, "a"), /usage limit/i);
    const other = await redeem(coupons.PERUSER1!, "b");
    assert.equal(other.discountPoisha, 100);
  });

  it("rollback: failed redemption writes nothing (no row, usedCount unchanged)", async () => {
    const Coupon = await getCouponModel();
    const Redemption = await getCouponRedemptionModel();
    const before = await Coupon.findOne({ code: coupons.ROLLBACK1 }).lean();
    await assert.rejects(() => redeem(coupons.ROLLBACK1!, "a", 1000));
    const after = await Coupon.findOne({ code: coupons.ROLLBACK1 }).lean();
    assert.equal(after!.usedCount, before!.usedCount);
    assert.equal(await Redemption.countDocuments({ couponId: before!._id }), 0);
    await assert.rejects(() => redeem("NOSUCHCODE999", "a"), /not found/i);
  });

  it("concurrent attempts: exactly usageLimit (3) of 8 succeed, ledger consistent", async () => {
    const users = ["a", "b", "c", "d", "e", "a", "b", "c"];
    const results = await Promise.allSettled(users.map((u) => redeem(coupons.RACE3!, u)));
    const ok = results.filter((r) => r.status === "fulfilled");
    assert.equal(ok.length, 3, JSON.stringify(results.map((r) => r.status)));
    const Coupon = await getCouponModel();
    const Redemption = await getCouponRedemptionModel();
    const c = await Coupon.findOne({ code: coupons.RACE3 }).lean();
    assert.equal(c!.usedCount, 3);
    assert.equal(await Redemption.countDocuments({ couponId: c!._id }), 3);
  });
});

describe("admin coupon management gates + clear cart", () => {
  it("coupon CRUD is admin-only; duplicate code → 409", async () => {
    assert.equal((await req("POST", "/api/v1/admin/coupons", { cookie: A(), body: { code: "HACK1", type: "fixed", valuePoisha: 100 } })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/admin/coupons")).res.status, 401);
    const dup = await req("POST", "/api/v1/admin/coupons", { cookie: adminCookie, body: { code: coupons.FIXED500, type: "fixed", valuePoisha: 100 } });
    assert.equal(dup.res.status, 409);
  });

  it("clear cart empties items and coupon", async () => {
    await req("POST", "/api/v1/cart/coupon", { cookie: A(), body: { code: coupons.PCT10 } });
    const cleared = await req("DELETE", "/api/v1/cart", { cookie: A() });
    assert.equal(cleared.res.status, 200);
    assert.deepEqual(cleared.json.data.lines, []);
    assert.equal(cleared.json.data.subtotalPoisha, 0);
    assert.equal(cleared.json.data.coupon, null);
  });
});

after(async () => {
  const Redemption = await getCouponRedemptionModel();
  const Coupon = await getCouponModel();
  const Cart = await getCartModel();
  const Wishlist = await getWishlistModel();
  const Product = await getProductModel();
  const Category = await getCategoryModel();
  const Store = await getStoreModel();
  await Redemption.deleteMany({ couponId: { $in: created.couponIds } });
  await Coupon.deleteMany({ _id: { $in: created.couponIds } });
  const userIds = Object.values(custId);
  await Cart.deleteMany({ userId: { $in: userIds } });
  await Wishlist.deleteMany({ userId: { $in: userIds } });
  await Product.deleteMany({ _id: { $in: created.productIds } });
  await Category.deleteMany({ _id: { $in: created.categoryIds } });
  await Store.deleteMany({ _id: { $in: created.storeIds } });
  for (const email of testEmails) await cleanupEmail(email);
  const leakedCarts = await Cart.countDocuments({ userId: { $in: userIds } });
  const leakedCoupons = await Coupon.countDocuments({ _id: { $in: created.couponIds } });
  const leakedUsers = await getDb().collection("user").countDocuments({ email: { $in: testEmails } });
  assert.equal(leakedCarts, 0);
  assert.equal(leakedCoupons, 0);
  assert.equal(leakedUsers, 0);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});
void storeAId;
