/**
 * Step 03 Phase 5 — live customer account integration tests (real app + Atlas).
 * Covers profile, address book (incl. default uniqueness + order snapshot
 * preservation), order history/reorder ownership, cart/wishlist ownership,
 * guest-merge edge cases, and password change with session revocation.
 * Product price/stock fixtures are set via the model for determinism; all
 * customer behaviour goes through the HTTP API.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { ObjectId } from "mongodb";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const NEW_PASSWORD = "brand-new-passphrase-2";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase5-${label}-${suffix}@example.com`;
const uniq = (base: string) => `${base}-${suffix}`;

const { default: app } = await import("../../src/app.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import("../../src/integrations/better-auth/role-assignment.js");
const { getCategoryModel } = await import("../../src/modules/categories/categories.model.js");
const { getStoreModel } = await import("../../src/modules/stores/stores.model.js");
const { getProductModel } = await import("../../src/modules/products/products.model.js");
const { getCartModel } = await import("../../src/modules/cart/cart.model.js");
const { getWishlistModel } = await import("../../src/modules/wishlist/wishlist.model.js");
const { getOrderModel } = await import("../../src/modules/orders/orders.model.js");
const { getCustomerAddressModel } = await import("../../src/modules/users/addresses.model.js");

let server: Server;
let baseUrl = "";
const testEmails: string[] = [];
const created = { categoryIds: [] as string[], storeIds: [] as string[], productIds: [] as string[] };
const userIds: string[] = [];

let adminCookie = "";
let managerCookie = "";
let managerUserId = "";
let catId = "";
let storeId = "";
const P: Record<string, string> = {};
const C: Record<string, string> = {}; // cookies
const U: Record<string, string> = {}; // user ids
const ADDR: Record<string, string> = {};

const HOME = {
  label: "Home",
  name: "Asha Begum",
  phone: "01712345678",
  street: "House 4, Road 9",
  area: "Dhanmondi",
  city: "Dhaka",
  postalCode: "1205",
};

let keySeq = 0;
const idem = () => `p5-${suffix}-${++keySeq}`;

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
    redirect: "manual",
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, json, cookie: cookieFrom(res) };
}

async function signUp(label: string, extra: Record<string, unknown> = {}) {
  const email = emailFor(label);
  testEmails.push(email);
  const r = await req("POST", "/api/auth/sign-up/email", {
    body: { email, password: PASSWORD, name: `P5 ${label}`, ...extra },
  });
  assert.ok(r.res.status >= 200 && r.res.status < 300, `signup ${label} ${r.res.status}`);
  const userId = String(r.json.user.id);
  userIds.push(userId);
  return { email, cookie: r.cookie, userId, body: r.json };
}

async function signIn(email: string, password = PASSWORD) {
  return req("POST", "/api/auth/sign-in/email", { body: { email, password } });
}

async function addressDocs(userId: string) {
  const Address = await getCustomerAddressModel();
  return Address.find({ userId: new ObjectId(userId) }).lean();
}

async function addToCart(cookie: string, productId: string, qty: number) {
  const r = await req("POST", "/api/v1/cart/items", { cookie, body: { productId, quantity: qty } });
  assert.equal(r.res.status, 201, JSON.stringify(r.json));
  return r;
}

async function checkoutWith(cookie: string, body: Record<string, unknown>) {
  return req("POST", "/api/v1/orders", {
    cookie,
    body: { paymentMethod: "cod", deliveryMethod: "standard", idempotencyKey: idem(), ...body },
  });
}

async function placeOrder(userKey: string, addressId: string, productKey = "p1", qty = 1) {
  await req("DELETE", "/api/v1/cart", { cookie: C[userKey]! });
  await addToCart(C[userKey]!, P[productKey]!, qty);
  const r = await checkoutWith(C[userKey]!, { addressId });
  assert.equal(r.res.status, 201, JSON.stringify(r.json));
  return r.json.data as { id: string; publicOrderNo: string; items: any[]; address: any };
}

async function setProduct(productKey: string, fields: Record<string, unknown>) {
  const Product = await getProductModel();
  await Product.updateOne({ _id: P[productKey] }, { $set: fields });
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const admin = await signUp("admin");
  await assignUserRole(admin.userId, "admin", null);
  adminCookie = (await signIn(admin.email)).cookie;

  const mgr = await signUp("mgr");
  managerUserId = mgr.userId;
  await assignUserRole(mgr.userId, "store_manager", null);

  for (const label of ["a", "b", "c"]) {
    const u = await signUp(`cust-${label}`);
    C[label] = u.cookie;
    U[label] = u.userId;
  }
  const pw = await signUp("pw");
  C.pw = pw.cookie;
  U.pw = pw.userId;

  const cat = await req("POST", "/api/v1/admin/categories", { cookie: adminCookie, body: { name: uniq("Acct") } });
  assert.equal(cat.res.status, 201);
  catId = cat.json.data.id;
  created.categoryIds.push(catId);

  const s = await req("POST", "/api/v1/admin/stores", { cookie: adminCookie, body: { name: uniq("P5 Store") } });
  assert.equal(s.res.status, 201);
  storeId = s.json.data.id;
  created.storeIds.push(storeId);
  const sp = await req("PATCH", `/api/v1/admin/stores/${storeId}`, {
    cookie: adminCookie,
    body: { status: "verified", managerId: managerUserId },
  });
  assert.equal(sp.res.status, 200, JSON.stringify(sp.json));
  managerCookie = (await signIn(mgr.email)).cookie;

  async function product(key: string, body: Record<string, unknown>) {
    const r = await req("POST", "/api/v1/store-manager/products", {
      cookie: managerCookie,
      body: { categoryId: catId, ...body },
    });
    assert.equal(r.res.status, 201, `${key}: ${JSON.stringify(r.json)}`);
    created.productIds.push(r.json.data.id);
    P[key] = r.json.data.id;
  }
  await product("p1", { name: uniq("Rice"), unit: "1kg", pricePoisha: 10000, stockQty: 10, status: "active" });
  await product("p2", { name: uniq("Oil"), unit: "1L", pricePoisha: 5000, stockQty: 5, status: "active" });
  await product("pDraft", { name: uniq("Draft"), unit: "pc", pricePoisha: 1000, stockQty: 5, status: "draft" });
  await product("pCap", { name: uniq("Cap"), unit: "pc", pricePoisha: 2000, stockQty: 6, status: "active" });
});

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

// ---------------------------------------------------------------------------

describe("profile read/update + invalid input", () => {
  it("GET /users/me returns the whitelisted profile only (no hashes/sessions/internal fields)", async () => {
    const r = await req("GET", "/api/v1/users/me", { cookie: C.a });
    assert.equal(r.res.status, 200);
    assert.equal(r.json.data.role, "customer");
    assert.equal(r.json.data.phone, null);
    for (const forbidden of ["password", "sessions", "token", "accounts", "passwordHash"]) {
      assert.equal(forbidden in r.json.data, false, `leaked ${forbidden}`);
    }
  });

  it("PATCH updates name and phone; GET reflects the persisted values", async () => {
    const r = await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: { name: "Asha Updated", phone: "+8801712345678" } });
    assert.equal(r.res.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.data.name, "Asha Updated");
    assert.equal(r.json.data.phone, "+8801712345678");
    const again = await req("GET", "/api/v1/users/me", { cookie: C.a });
    assert.equal(again.json.data.name, "Asha Updated");
    assert.equal(again.json.data.phone, "+8801712345678");
  });

  it("invalid profile input is rejected with 400 and nothing changes", async () => {
    assert.equal((await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: { phone: "12345" } })).res.status, 400);
    assert.equal((await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: { name: "   " } })).res.status, 400);
    assert.equal((await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: {} })).res.status, 400);
    assert.equal((await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: { image: "not-a-url" } })).res.status, 400);
    const me = await req("GET", "/api/v1/users/me", { cookie: C.a });
    assert.equal(me.json.data.name, "Asha Updated");
  });

  it("phone can be cleared with null", async () => {
    const r = await req("PATCH", "/api/v1/users/me", { cookie: C.a, body: { phone: null } });
    assert.equal(r.res.status, 200);
    assert.equal(r.json.data.phone, null);
  });

  it("sign-up cannot set phone or role (create hook strips both)", async () => {
    const u = await signUp("signupattack", { role: "admin", phone: "01799999999" });
    const me = await req("GET", "/api/v1/users/me", { cookie: u.cookie });
    assert.equal(me.json.data.role, "customer");
    assert.equal(me.json.data.phone, null);
    assert.equal(me.json.data.storeId, null);
  });
});

describe("role escalation attempts", () => {
  it("privileged, identity and status fields in PATCH are rejected (400) and persist nothing", async () => {
    for (const field of [
      { role: "admin" },
      { role: "store_manager" },
      { storeId: storeId },
      { email: "takeover@example.com" },
      { emailVerified: true },
      { status: "suspended" },
    ]) {
      const r = await req("PATCH", "/api/v1/users/me", { cookie: C.b, body: { name: "Hacker", ...field } });
      assert.equal(r.res.status, 400, JSON.stringify(field));
    }
    const doc = await getDb().collection("user").findOne({ _id: new ObjectId(U.b) });
    assert.equal(doc!.role, "customer");
    assert.ok(!doc!.storeId);
    assert.notEqual(doc!.name, "Hacker");
  });

  it("customers cannot reach manager/admin surfaces", async () => {
    assert.equal((await req("GET", "/api/v1/admin/categories", { cookie: C.b })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/store-manager/products", { cookie: C.b })).res.status, 403);
  });
});

describe("unauthorized requests", () => {
  it("every account route rejects anonymous callers with 401", async () => {
    const routes: Array<[string, string, unknown?]> = [
      ["GET", "/api/v1/users/me"],
      ["PATCH", "/api/v1/users/me", { name: "x" }],
      ["POST", "/api/v1/users/me/password", { currentPassword: "a", newPassword: "bbbbbbbb" }],
      ["GET", "/api/v1/users/me/overview"],
      ["GET", "/api/v1/users/me/addresses"],
      ["POST", "/api/v1/users/me/addresses", HOME],
      ["PATCH", `/api/v1/users/me/addresses/${"a".repeat(24)}`, { city: "x" }],
      ["DELETE", `/api/v1/users/me/addresses/${"a".repeat(24)}`],
      ["POST", `/api/v1/users/me/addresses/${"a".repeat(24)}/default`],
      ["POST", `/api/v1/orders/${"a".repeat(24)}/reorder`],
      ["POST", "/api/v1/cart/merge", { items: [{ productId: "a".repeat(24), quantity: 1 }] }],
    ];
    for (const [method, path, body] of routes) {
      const r = await req(method, path, { body });
      assert.equal(r.res.status, 401, `${method} ${path} -> ${r.res.status}`);
    }
  });

  it("staff accounts are denied the customer address book and overview (403)", async () => {
    assert.equal((await req("GET", "/api/v1/users/me/addresses", { cookie: managerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/users/me/overview", { cookie: managerCookie })).res.status, 403);
    assert.equal((await req("GET", "/api/v1/users/me", { cookie: managerCookie })).res.status, 200);
  });
});

describe("address book CRUD + validation", () => {
  it("starts empty; first address becomes default automatically", async () => {
    const list = await req("GET", "/api/v1/users/me/addresses", { cookie: C.a });
    assert.equal(list.res.status, 200);
    assert.deepEqual(list.json.data, []);
    const created = await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: HOME });
    assert.equal(created.res.status, 201, JSON.stringify(created.json));
    assert.equal(created.json.data.isDefault, true);
    assert.equal(created.json.data.label, "Home");
    ADDR.home = created.json.data.id;
  });

  it("second address is not default; list orders default first", async () => {
    const r = await req("POST", "/api/v1/users/me/addresses", {
      cookie: C.a,
      body: { label: "Office", name: "Asha Begum", phone: "01812345678", street: "Office Tower 2", city: "Dhaka" },
    });
    assert.equal(r.res.status, 201);
    assert.equal(r.json.data.isDefault, false);
    ADDR.office = r.json.data.id;
    const list = await req("GET", "/api/v1/users/me/addresses", { cookie: C.a });
    assert.equal(list.json.data.length, 2);
    assert.equal(list.json.data[0].id, ADDR.home);
  });

  it("PATCH updates allowed fields; default/owner/empty/invalid patches are rejected", async () => {
    const ok = await req("PATCH", `/api/v1/users/me/addresses/${ADDR.office}`, { cookie: C.a, body: { city: "Chattogram" } });
    assert.equal(ok.res.status, 200);
    assert.equal(ok.json.data.city, "Chattogram");
    assert.equal(ok.json.data.isDefault, false);
    assert.equal((await req("PATCH", `/api/v1/users/me/addresses/${ADDR.office}`, { cookie: C.a, body: { isDefault: true } })).res.status, 400);
    assert.equal((await req("PATCH", `/api/v1/users/me/addresses/${ADDR.office}`, { cookie: C.a, body: { userId: U.b } })).res.status, 400);
    assert.equal((await req("PATCH", `/api/v1/users/me/addresses/${ADDR.office}`, { cookie: C.a, body: {} })).res.status, 400);
    assert.equal((await req("PATCH", `/api/v1/users/me/addresses/${ADDR.office}`, { cookie: C.a, body: { phone: "123" } })).res.status, 400);
  });

  it("required address fields are validated on create; ownership keys rejected", async () => {
    for (const key of ["name", "phone", "street", "city"]) {
      const { [key]: _omit, ...rest } = HOME;
      assert.equal((await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: rest })).res.status, 400, `missing ${key}`);
    }
    assert.equal((await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, phone: "123" } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, userId: U.b } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, bogus: 1 } })).res.status, 400);
  });

  it("malformed address ids are 400; unknown well-formed ids are 404", async () => {
    assert.equal((await req("PATCH", "/api/v1/users/me/addresses/not-an-id", { cookie: C.a, body: { city: "x" } })).res.status, 400);
    assert.equal((await req("DELETE", "/api/v1/users/me/addresses/not-an-id", { cookie: C.a })).res.status, 400);
    assert.equal((await req("DELETE", `/api/v1/users/me/addresses/${"f".repeat(24)}`, { cookie: C.a })).res.status, 404);
  });

  it("address count cap (10) is enforced with 409", async () => {
    // A currently has 2 addresses; add 8 more to reach the cap, then one more must fail.
    for (let i = 0; i < 8; i++) {
      const r = await req("POST", "/api/v1/users/me/addresses", {
        cookie: C.a,
        body: { ...HOME, label: `Extra ${i}`, street: `Lane ${i}` },
      });
      assert.equal(r.res.status, 201, JSON.stringify(r.json));
    }
    const over = await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, label: "Too many" } });
    assert.equal(over.res.status, 409);
    assert.equal(over.json.error.code, "CONFLICT");
    const list = await req("GET", "/api/v1/users/me/addresses", { cookie: C.a });
    assert.equal(list.json.data.length, 10);
    // Trim back to 3 so later default-uniqueness scenarios stay small.
    for (const a of list.json.data.slice(3)) {
      assert.equal((await req("DELETE", `/api/v1/users/me/addresses/${a.id}`, { cookie: C.a })).res.status, 200);
    }
    const trimmed = await req("GET", "/api/v1/users/me/addresses", { cookie: C.a });
    assert.equal(trimmed.json.data.length, 3);
    ADDR.home = trimmed.json.data.find((a: any) => a.isDefault).id;
    ADDR.office = trimmed.json.data.find((a: any) => a.label === "Office")?.id ?? trimmed.json.data[1].id;
    ADDR.third = trimmed.json.data.find((a: any) => a.id !== ADDR.home && a.id !== ADDR.office).id;
  });
});

describe("cross-user address access", () => {
  it("another customer cannot list, read, edit, delete or default someone else's address", async () => {
    const bList = await req("GET", "/api/v1/users/me/addresses", { cookie: C.b });
    assert.deepEqual(bList.json.data, []);
    assert.equal((await req("PATCH", `/api/v1/users/me/addresses/${ADDR.home}`, { cookie: C.b, body: { city: "Hacked" } })).res.status, 404);
    assert.equal((await req("DELETE", `/api/v1/users/me/addresses/${ADDR.home}`, { cookie: C.b })).res.status, 404);
    assert.equal((await req("POST", `/api/v1/users/me/addresses/${ADDR.office}/default`, { cookie: C.b })).res.status, 404);
    const docs = await addressDocs(U.a!);
    assert.equal(docs.length, 3);
    assert.ok(docs.every((d) => d.city !== "Hacked"));
  });

  it("checkout with another customer's addressId is 404 and places no order", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.b });
    await addToCart(C.b!, P.p2!, 1);
    const Order = await getOrderModel();
    const before = await Order.countDocuments({ userId: U.b });
    const r = await checkoutWith(C.b!, { addressId: ADDR.home });
    assert.equal(r.res.status, 404, JSON.stringify(r.json));
    assert.equal(await Order.countDocuments({ userId: U.b }), before);
    const cart = await req("GET", "/api/v1/cart", { cookie: C.b });
    assert.equal(cart.json.data.lines.length, 1, "failed checkout keeps the cart");
    await req("DELETE", "/api/v1/cart", { cookie: C.b });
  });
});

describe("default address uniqueness (DB-enforced)", () => {
  it("setting a new default unsets the previous one; repeat is idempotent; DB holds exactly one default", async () => {
    const set = await req("POST", `/api/v1/users/me/addresses/${ADDR.third}/default`, { cookie: C.a });
    assert.equal(set.res.status, 200);
    assert.equal(set.json.data.isDefault, true);
    assert.equal((await req("POST", `/api/v1/users/me/addresses/${ADDR.third}/default`, { cookie: C.a })).res.status, 200);
    const docs = await addressDocs(U.a!);
    assert.equal(docs.filter((d) => d.isDefault).length, 1);
    assert.equal(docs.find((d) => d.isDefault)!._id.toString(), ADDR.third);
  });

  it("creating with isDefault:true moves the default; plain create never steals it", async () => {
    const plain = await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, label: "Plain" } });
    assert.equal(plain.json.data.isDefault, false);
    const forced = await req("POST", "/api/v1/users/me/addresses", { cookie: C.a, body: { ...HOME, label: "Forced", isDefault: true } });
    assert.equal(forced.json.data.isDefault, true);
    ADDR.forced = forced.json.data.id;
    const docs = await addressDocs(U.a!);
    assert.equal(docs.filter((d) => d.isDefault).length, 1);
    assert.equal(docs.find((d) => d.isDefault)!._id.toString(), ADDR.forced);
  });

  it("database index rejects a second default for the same customer", async () => {
    const Address = await getCustomerAddressModel();
    await assert.rejects(
      () => Address.create({ userId: new ObjectId(U.a), name: "X", phone: "01712345678", street: "S", city: "C", isDefault: true }),
      (err: { code?: number }) => err.code === 11000,
    );
  });

  it("deleting the default promotes a remaining address so one default always exists", async () => {
    const del = await req("DELETE", `/api/v1/users/me/addresses/${ADDR.forced}`, { cookie: C.a });
    assert.equal(del.res.status, 200);
    assert.ok(del.json.data.newDefaultAddressId);
    const docs = await addressDocs(U.a!);
    assert.equal(docs.length, 4, "five addresses before the delete, four after");
    assert.equal(docs.filter((d) => d.isDefault).length, 1);
    assert.ok(docs.every((d) => d._id.toString() !== ADDR.forced));
  });
});

describe("order snapshot preservation + checkout address source", () => {
  let snapOrder: { id: string; publicOrderNo: string };
  let snapAddrId = "";

  it("order keeps the address snapshot after the address is edited and deleted", async () => {
    const created = await req("POST", "/api/v1/users/me/addresses", {
      cookie: C.a,
      body: { ...HOME, label: "Snapshot", name: "Snap Name", street: "Old Street 1" },
    });
    snapAddrId = created.json.data.id;
    snapOrder = await placeOrder("a", snapAddrId, "p1", 1);
    assert.equal(snapOrder.address.street, "Old Street 1");
    assert.equal(snapOrder.address.name, "Snap Name");
    assert.equal("id" in snapOrder.address, false, "snapshot must not carry address ids");
    assert.equal("isDefault" in snapOrder.address, false);
    assert.equal("label" in snapOrder.address, false);

    const edit = await req("PATCH", `/api/v1/users/me/addresses/${snapAddrId}`, { cookie: C.a, body: { street: "New Street 2", name: "Changed" } });
    assert.equal(edit.res.status, 200);
    const afterEdit = await req("GET", `/api/v1/orders/${snapOrder.id}`, { cookie: C.a });
    assert.equal(afterEdit.json.data.address.street, "Old Street 1");
    assert.equal(afterEdit.json.data.address.name, "Snap Name");

    const del = await req("DELETE", `/api/v1/users/me/addresses/${snapAddrId}`, { cookie: C.a });
    assert.equal(del.res.status, 200);
    const afterDelete = await req("GET", `/api/v1/orders/${snapOrder.id}`, { cookie: C.a });
    assert.equal(afterDelete.res.status, 200);
    assert.equal(afterDelete.json.data.address.street, "Old Street 1");
    assert.equal(afterDelete.json.data.status, "confirmed");

    await addToCart(C.a!, P.p2!, 1);
    const reuse = await checkoutWith(C.a!, { addressId: snapAddrId });
    assert.equal(reuse.res.status, 404, "deleted address cannot be used for new checkout");
  });

  it("checkout requires exactly one of addressId or inline address", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    await addToCart(C.a!, P.p2!, 1);
    assert.equal((await checkoutWith(C.a!, { addressId: ADDR.third, address: HOME })).res.status, 400);
    assert.equal((await checkoutWith(C.a!, {})).res.status, 400);
    assert.equal((await checkoutWith(C.a!, { addressId: "bogus" })).res.status, 400);
    const { label: _label, ...inline } = HOME;
    const ok = await checkoutWith(C.a!, { address: inline });
    assert.equal(ok.res.status, 201, JSON.stringify(ok.json));
    assert.equal(ok.json.data.address.street, HOME.street, "inline address still snapshots");
  });
});

describe("order history pagination + detail + cross-user order access", () => {
  let orderA1 = "";
  let orderA1No = "";

  it("order history paginates with meta and rejects bad paging", async () => {
    // A already has orders from the snapshot/inline tests; place more for paging.
    const home = ADDR.third!;
    for (let i = 0; i < 3; i++) {
      const o = await placeOrder("a", home, "p1", 1);
      if (i === 0) {
        orderA1 = o.id;
        orderA1No = o.publicOrderNo;
      }
    }
    const all = await req("GET", "/api/v1/orders?limit=100", { cookie: C.a });
    const total = all.json.meta.total;
    assert.ok(total >= 5, `expected >=5 orders, got ${total}`);

    const p1 = await req("GET", "/api/v1/orders?page=1&limit=2", { cookie: C.a });
    const p2 = await req("GET", "/api/v1/orders?page=2&limit=2", { cookie: C.a });
    assert.equal(p1.res.status, 200);
    assert.equal(p1.json.data.length, 2);
    assert.equal(p1.json.meta.page, 1);
    assert.equal(p1.json.meta.limit, 2);
    assert.equal(p1.json.meta.total, total);
    assert.equal(p1.json.meta.totalPages, Math.ceil(total / 2));
    const ids1 = new Set(p1.json.data.map((o: any) => o.id));
    assert.equal(p2.json.data.some((o: any) => ids1.has(o.id)), false, "pages must not overlap");

    const last = await req("GET", `/api/v1/orders?page=${Math.ceil(total / 2)}&limit=2`, { cookie: C.a });
    assert.ok(last.json.data.length >= 1);
    const beyond = await req("GET", `/api/v1/orders?page=${Math.ceil(total / 2) + 5}&limit=2`, { cookie: C.a });
    assert.equal(beyond.json.data.length, 0);

    assert.equal((await req("GET", "/api/v1/orders?limit=101", { cookie: C.a })).res.status, 400);
    assert.equal((await req("GET", "/api/v1/orders?page=0", { cookie: C.a })).res.status, 400);

    const filtered = await req("GET", "/api/v1/orders?status=confirmed&limit=100", { cookie: C.a });
    assert.ok(filtered.json.data.every((o: any) => o.status === "confirmed"));
  });

  it("order detail resolves by id and by public number; overview counts the orders", async () => {
    const byId = await req("GET", `/api/v1/orders/${orderA1}`, { cookie: C.a });
    const byNo = await req("GET", `/api/v1/orders/${encodeURIComponent(orderA1No)}`, { cookie: C.a });
    assert.equal(byId.res.status, 200);
    assert.equal(byNo.res.status, 200);
    assert.equal(byId.json.data.id, byNo.json.data.id);
    assert.ok(byId.json.data.items.length >= 1);

    const overview = await req("GET", "/api/v1/users/me/overview", { cookie: C.a });
    assert.equal(overview.res.status, 200);
    assert.equal(overview.json.data.orders.total, (await req("GET", "/api/v1/orders?limit=100", { cookie: C.a })).json.meta.total);
    assert.ok(overview.json.data.addresses.count >= 1);
    assert.ok(overview.json.data.addresses.defaultAddressId);
    assert.equal(typeof overview.json.data.cart.subtotalPoisha, "number");
  });

  it("another customer cannot read, cancel or reorder this customer's orders (404)", async () => {
    assert.equal((await req("GET", `/api/v1/orders/${orderA1}`, { cookie: C.b })).res.status, 404);
    assert.equal((await req("GET", `/api/v1/orders/${encodeURIComponent(orderA1No)}`, { cookie: C.b })).res.status, 404);
    assert.equal((await req("POST", `/api/v1/orders/${orderA1}/cancel`, { cookie: C.b })).res.status, 404);
    assert.equal((await req("POST", `/api/v1/orders/${orderA1}/reorder`, { cookie: C.b })).res.status, 404);
    const bOrders = await req("GET", "/api/v1/orders", { cookie: C.b });
    assert.equal(bOrders.json.meta.total, 0);
  });
});

describe("reorder: current prices, stock caps and unavailable lines", () => {
  let source = "";

  before(async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    await setProduct("p1", { stockQty: 10, reservedQty: 0, pricePoisha: 10000, status: "active" });
    await setProduct("p2", { stockQty: 5, reservedQty: 0, pricePoisha: 5000, status: "active" });
    await addToCart(C.a!, P.p1!, 2);
    await addToCart(C.a!, P.p2!, 1);
    const placed = await checkoutWith(C.a!, { addressId: ADDR.third });
    assert.equal(placed.res.status, 201, JSON.stringify(placed.json));
    source = placed.json.data.id;
  });

  it("reorder copies lines into the cart at CURRENT price and places no new order", async () => {
    const Order = await getOrderModel();
    const before = await Order.countDocuments({ userId: U.a });
    await setProduct("p1", { pricePoisha: 12000 });
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    const r = await req("POST", `/api/v1/orders/${source}/reorder`, { cookie: C.a });
    assert.equal(r.res.status, 200, JSON.stringify(r.json));
    assert.deepEqual(r.json.data.conflicts, []);
    const p1Line = r.json.data.cart.lines.find((l: any) => l.productId === P.p1);
    assert.equal(p1Line.quantity, 2);
    assert.equal(p1Line.pricePoisha, 12000, "must use the current price, not the historical 10000");
    assert.equal(r.json.data.cart.subtotalPoisha, 2 * 12000 + 5000);
    assert.equal(await Order.countDocuments({ userId: U.a }), before, "reorder must not place an order");
    await setProduct("p1", { pricePoisha: 10000 });
  });

  it("unavailable (draft) lines are reported as conflicts and not added", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    await setProduct("p2", { status: "draft" });
    const r = await req("POST", `/api/v1/orders/${source}/reorder`, { cookie: C.a });
    assert.equal(r.res.status, 200);
    const conflict = r.json.data.conflicts.find((c: any) => c.productId === P.p2);
    assert.equal(conflict.reason, "unavailable");
    assert.equal(conflict.appliedQuantity, 0);
    assert.equal(r.json.data.cart.lines.some((l: any) => l.productId === P.p2), false);
    assert.equal(r.json.data.cart.lines.some((l: any) => l.productId === P.p1), true);
    await setProduct("p2", { status: "active" });
  });

  it("stock below the order quantity caps the reorder line and reports it", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    await setProduct("p1", { stockQty: 1, reservedQty: 0 });
    const r = await req("POST", `/api/v1/orders/${source}/reorder`, { cookie: C.a });
    const capped = r.json.data.conflicts.find((c: any) => c.productId === P.p1);
    assert.equal(capped.reason, "capped_at_stock");
    assert.equal(capped.requestedQuantity, 2);
    assert.equal(capped.appliedQuantity, 1);
    assert.equal(r.json.data.cart.lines.find((l: any) => l.productId === P.p1).quantity, 1);
    await setProduct("p1", { stockQty: 10 });
  });

  it("reorder of an order whose product was deleted reports it as unavailable", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    const Product = await getProductModel();
    const tmp = await Product.create({
      name: uniq("Ephemeral"), slug: uniq("ephemeral").toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      unit: "pc", pricePoisha: 1000, categoryId: catId, storeId, stockQty: 3, status: "active",
    });
    await addToCart(C.a!, String(tmp._id), 1);
    const order = await checkoutWith(C.a!, { addressId: ADDR.third });
    assert.equal(order.res.status, 201, JSON.stringify(order.json));
    await Product.deleteOne({ _id: tmp._id });
    const r = await req("POST", `/api/v1/orders/${order.json.data.id}/reorder`, { cookie: C.a });
    assert.equal(r.res.status, 200);
    assert.equal(r.json.data.conflicts.find((c: any) => c.productId === String(tmp._id))?.reason, "unavailable");
  });
});

describe("cart and wishlist ownership", () => {
  it("carts and wishlists are strictly per customer", async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.a });
    await req("DELETE", "/api/v1/cart", { cookie: C.b });
    await addToCart(C.a!, P.p1!, 1);
    const bCart = await req("GET", "/api/v1/cart", { cookie: C.b });
    assert.deepEqual(bCart.json.data.lines, []);
    assert.equal((await req("PATCH", `/api/v1/cart/items/${P.p1}`, { cookie: C.b, body: { quantity: 1 } })).res.status, 404);
    assert.equal((await req("DELETE", `/api/v1/cart/items/${P.p1}`, { cookie: C.b })).res.status, 404);
    assert.equal((await req("GET", "/api/v1/cart", { cookie: C.a })).json.data.lines.length, 1);
  });

  it("wishlist add is idempotent, remove is idempotent, and lists never cross customers", async () => {
    assert.equal((await req("POST", `/api/v1/wishlist/${P.p2}`, { cookie: C.a })).res.status, 201);
    const again = await req("POST", `/api/v1/wishlist/${P.p2}`, { cookie: C.a });
    assert.equal(again.json.data.length, 1);
    assert.deepEqual(await req("GET", "/api/v1/wishlist", { cookie: C.b }).then((r) => r.json.data), []);
    const overview = await req("GET", "/api/v1/users/me/overview", { cookie: C.a });
    assert.equal(overview.json.data.wishlist.count, 1);
    assert.equal((await req("DELETE", `/api/v1/wishlist/${P.p2}`, { cookie: C.a })).json.data.length, 0);
    assert.equal((await req("DELETE", `/api/v1/wishlist/${P.p2}`, { cookie: C.a })).res.status, 200);
    assert.equal((await req("POST", "/api/v1/wishlist/not-an-id", { cookie: C.a })).res.status, 400);
  });
});

describe("guest-merge edge cases", () => {
  before(async () => {
    await req("DELETE", "/api/v1/cart", { cookie: C.c });
    await setProduct("p1", { stockQty: 10, reservedQty: 0, status: "active" });
    await setProduct("pCap", { stockQty: 6, reservedQty: 0, status: "active" });
  });

  it("duplicate lines in one merge request sum, within stock, with no conflicts", async () => {
    const r = await req("POST", "/api/v1/cart/merge", {
      cookie: C.c,
      body: { items: [{ productId: P.p1, quantity: 3 }, { productId: P.p1, quantity: 2 }] },
    });
    assert.equal(r.res.status, 200, JSON.stringify(r.json));
    assert.deepEqual(r.json.data.conflicts, []);
    assert.equal(r.json.data.cart.lines.find((l: any) => l.productId === P.p1).quantity, 5);
  });

  it("over-stock merge caps the total at availability and reports the applied delta", async () => {
    const r = await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: P.p1, quantity: 50 }] } });
    const c = r.json.data.conflicts.find((x: any) => x.productId === P.p1);
    assert.equal(c.reason, "capped_at_stock");
    assert.equal(c.appliedQuantity, 5);
    assert.equal(r.json.data.cart.lines.find((l: any) => l.productId === P.p1).quantity, 10);
  });

  it("stock drop below an existing line does NOT shrink the line on merge (bug fix)", async () => {
    await setProduct("p1", { stockQty: 3 });
    const r = await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: P.p1, quantity: 1 }] } });
    assert.equal(r.res.status, 200);
    const c = r.json.data.conflicts.find((x: any) => x.productId === P.p1);
    assert.equal(c.appliedQuantity, 0);
    const line = r.json.data.cart.lines.find((l: any) => l.productId === P.p1);
    assert.equal(line.quantity, 10, "existing quantity must be preserved");
    assert.equal(line.unavailableReason, "insufficient_stock", "the stock problem is flagged on read");
    await setProduct("p1", { stockQty: 10 });
  });

  it("unknown well-formed product and draft product are reported as unavailable, not added", async () => {
    const r = await req("POST", "/api/v1/cart/merge", {
      cookie: C.c,
      body: { items: [{ productId: "f".repeat(24), quantity: 1 }, { productId: P.pDraft, quantity: 1 }] },
    });
    assert.equal(r.res.status, 200);
    assert.deepEqual(r.json.data.conflicts.map((c: any) => c.reason), ["unavailable", "unavailable"]);
    assert.equal(r.json.data.cart.lines.some((l: any) => l.productId === P.pDraft), false);
  });

  it("zero-stock product cannot be merged (out_of_stock conflict)", async () => {
    await setProduct("pCap", { stockQty: 0 });
    const r = await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: P.pCap, quantity: 2 }] } });
    assert.equal(r.json.data.conflicts[0].reason, "out_of_stock");
    assert.equal(r.json.data.cart.lines.some((l: any) => l.productId === P.pCap), false);
    await setProduct("pCap", { stockQty: 6 });
  });

  it("malformed, empty, price-smuggling and zero-quantity merges are rejected (400); anonymous is 401", async () => {
    assert.equal((await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [] } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: "bogus", quantity: 1 }] } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: P.p1, quantity: 0 }] } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/merge", { cookie: C.c, body: { items: [{ productId: P.p1, quantity: 1, pricePoisha: 1 }] } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/cart/merge", { body: { items: [{ productId: P.p1, quantity: 1 }] } })).res.status, 401);
  });
});

describe("password change through Better Auth (session-safe)", () => {
  it("wrong current password, reused password and short new password are rejected (400)", async () => {
    const wrong = await req("POST", "/api/v1/users/me/password", {
      cookie: C.pw,
      body: { currentPassword: "not-the-password", newPassword: NEW_PASSWORD },
    });
    assert.equal(wrong.res.status, 400);
    assert.match(wrong.json.error.message, /Current password is incorrect/);
    assert.equal((await req("POST", "/api/v1/users/me/password", { cookie: C.pw, body: { currentPassword: PASSWORD, newPassword: PASSWORD } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/users/me/password", { cookie: C.pw, body: { currentPassword: PASSWORD, newPassword: "short" } })).res.status, 400);
    assert.equal((await req("POST", "/api/v1/users/me/password", { cookie: C.pw, body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD, role: "admin" } })).res.status, 400);
  });

  it("success revokes other sessions, keeps this device signed in via the new cookie, and rotates the password", async () => {
    const pwEmail = testEmails.find((e) => e.startsWith("phase5-pw-"))!;
    const otherSession = await signIn(pwEmail);
    assert.equal(otherSession.res.status, 200);
    const otherCookie = otherSession.cookie;
    const thisCookie = C.pw!;

    const r = await req("POST", "/api/v1/users/me/password", {
      cookie: thisCookie,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });
    assert.equal(r.res.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.data.passwordChanged, true);
    assert.ok(r.cookie.length > 0, "a refreshed session cookie is forwarded to the client");
    assert.equal(JSON.stringify(r.json).includes("token"), false, "tokens are not echoed in the body");

    assert.equal((await req("GET", "/api/v1/users/me", { cookie: thisCookie })).res.status, 401, "old cookie revoked");
    assert.equal((await req("GET", "/api/v1/users/me", { cookie: otherCookie })).res.status, 401, "other device revoked");
    assert.equal((await req("GET", "/api/v1/users/me", { cookie: r.cookie })).res.status, 200, "current device stays signed in");

    assert.equal((await signIn(pwEmail, PASSWORD)).res.status, 401, "old password no longer works");
    assert.equal((await signIn(pwEmail, NEW_PASSWORD)).res.status, 200, "new password works");
    C.pw = r.cookie;
  });
});

// ---------------------------------------------------------------------------

after(async () => {
  const Order = await getOrderModel();
  const Cart = await getCartModel();
  const Wishlist = await getWishlistModel();
  const Address = await getCustomerAddressModel();
  const Product = await getProductModel();
  const Category = await getCategoryModel();
  const Store = await getStoreModel();
  await Order.deleteMany({ userId: { $in: userIds.map((id) => new ObjectId(id)) } });
  await Address.deleteMany({ userId: { $in: userIds.map((id) => new ObjectId(id)) } });
  await Cart.deleteMany({ userId: { $in: userIds.map((id) => new ObjectId(id)) } });
  await Wishlist.deleteMany({ userId: { $in: userIds.map((id) => new ObjectId(id)) } });
  await Product.deleteMany({ _id: { $in: created.productIds } });
  await Category.deleteMany({ _id: { $in: created.categoryIds } });
  await Store.deleteMany({ _id: { $in: created.storeIds } });
  for (const email of testEmails) await cleanupEmail(email);
  const leakedAddresses = await Address.countDocuments({ userId: { $in: userIds.map((id) => new ObjectId(id)) } });
  const leakedUsers = await getDb().collection("user").countDocuments({ email: { $in: testEmails } });
  const leakedProducts = await Product.countDocuments({ _id: { $in: created.productIds } });
  assert.equal(leakedAddresses, 0);
  assert.equal(leakedUsers, 0);
  assert.equal(leakedProducts, 0);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});
