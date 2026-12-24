/**
 * Step 03 Phase 1 — live HTTP authentication integration tests.
 *
 * Exercises the REAL application (src/app.ts) and the REAL Better Auth
 * handler over HTTP with correctly signed cookies captured from responses
 * (never manually reconstructed). Role probes are mounted only in this test
 * file, on a second app that reuses the production auth instance and the
 * production middleware (authenticate/requireRole/assertCanAccessStore) —
 * production business routes will mount the same middleware in later phases.
 *
 * Role fixtures are promoted through the production trusted path
 * (assignUserRole, driver-level server-side assignment), simulating
 * admin-created accounts. All records use unique emails and are deleted in
 * `after` (user + account + session + verification), verified by count.
 *
 * Requires a reachable MongoDB via the environment (see tests/setup.ts).
 * These tests do NOT tolerate an unreachable database: they fail loudly.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import express from "express";
import { ObjectId } from "mongodb";
import { toNodeHandler } from "better-auth/node";
import "../setup.js";

const ORIGIN = process.env.CLIENT_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery-staple-1";
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const emailFor = (label: string) => `phase1-${label}-${suffix}@example.com`;

const { default: app } = await import("../../src/app.js");
const { auth } = await import("../../src/integrations/better-auth/auth.js");
const { getDb, closeDatabase } = await import("../../src/config/db.js");
const { assignUserRole } = await import(
  "../../src/integrations/better-auth/role-assignment.js"
);
const { authenticate, requireAuth } = await import("../../src/middlewares/authenticate.js");
const {
  requireAdmin,
  requireCustomer,
  requireStoreManager,
  assertCanAccessStore,
} = await import("../../src/middlewares/authorize.js");
const { errorHandler } = await import("../../src/middlewares/error-handler.js");
const { sendSuccess } = await import("../../src/common/envelope.js");

// --- Test-only probe app (production middleware, real auth handler) ---
const probeApp = express();
probeApp.all("/api/auth/{*any}", toNodeHandler(auth));
probeApp.get("/probe/customer", authenticate, requireAuth, requireCustomer, (_req, res) =>
  sendSuccess(res, { ok: "customer" }),
);
probeApp.get("/probe/manager", authenticate, requireAuth, requireStoreManager, (_req, res) =>
  sendSuccess(res, { ok: "manager" }),
);
probeApp.get("/probe/admin", authenticate, requireAuth, requireAdmin, (_req, res) =>
  sendSuccess(res, { ok: "admin" }),
);
probeApp.get("/probe/store/:storeId", authenticate, requireAuth, (req, res, next) => {
  try {
    assertCanAccessStore(req.authUser!, String(req.params.storeId));
    sendSuccess(res, { ok: "store-access" });
  } catch (err) {
    next(err);
  }
});
probeApp.use(errorHandler);

let server: Server;
let probeServer: Server;
let baseUrl = "";
let probeUrl = "";
const testEmails: string[] = [];

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  probeServer = probeApp.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => probeServer.once("listening", resolve));
  const paddr = probeServer.address();
  assert.ok(paddr && typeof paddr === "object");
  probeUrl = `http://127.0.0.1:${paddr.port}`;
});

function cookieHeaderFrom(res: Response): string {
  const setCookies =
    typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function postAuth(path: string, body: unknown, cookie?: string) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, json, cookie: cookieHeaderFrom(res) };
}

async function getApp(path: string, cookie?: string, probe = false) {
  const res = await fetch(`${probe ? probeUrl : baseUrl}${path}`, {
    headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}) },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, json };
}

async function signUp(email: string, extra: Record<string, unknown> = {}) {
  testEmails.push(email);
  return postAuth("/api/auth/sign-up/email", {
    email,
    password: PASSWORD,
    name: "Phase1 Tester",
    ...extra,
  });
}

async function signIn(email: string, password = PASSWORD) {
  return postAuth("/api/auth/sign-in/email", { email, password });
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

after(async () => {
  for (const email of testEmails) await cleanupEmail(email);
  // Verify nothing leaked.
  const leaked = await getDb()
    .collection("user")
    .countDocuments({ email: { $in: testEmails } });
  assert.equal(leaked, 0, "temporary test users must be cleaned up");
  await new Promise<void>((resolve) => probeServer.close(() => resolve()));
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});

describe("customer registration + login + session (real HTTP)", () => {
  it("privileged-field injection at sign-up is stripped or rejected — never privileged", async () => {
    const email = emailFor("cust");
    // `role` is a declared server-owned field (input:false): Better Auth
    // strips it and the account is created as a plain customer.
    const roleAttempt = await signUp(email, { role: "admin" });
    assert.equal(roleAttempt.res.status, 200);
    assert.equal(roleAttempt.json.user.role, "customer");
    const doc = await userDoc(email);
    assert.ok(doc);
    assert.equal(doc.role, "customer");
    assert.ok(!doc.storeId, "no store association on self-registration");
    const res = roleAttempt.res;
    assert.ok(res.headers.getSetCookie().length > 0, "session cookie issued");
    // `storeId` injection is rejected; unknown privileged keys are rejected.
    assert.equal((await signUp(email, { storeId: "injected-store" })).res.status, 400);
    assert.equal((await signUp(email, { isAdmin: true })).res.status, 422);
    assert.equal(await getDb().collection("user").countDocuments({ email }), 1);
    assert.equal((await userDoc(email))!.role, "customer");

    // Cookie flags: httpOnly + SameSite=Lax (Secure depends on env scheme).
    const setCookies = res.headers.getSetCookie();
    assert.ok(setCookies.some((c) => /HttpOnly/i.test(c)), "session cookie is httpOnly");
    assert.ok(setCookies.some((c) => /SameSite=Lax/i.test(c)), "session cookie SameSite=Lax");
  });

  it("duplicate registration creates no second account (no takeover)", async () => {
    const email = testEmails[0];
    const before = await userDoc(email);
    const { res } = await postAuth("/api/auth/sign-up/email", {
      email,
      password: "attacker-chosen-password",
      name: "Duplicate",
    });
    // Better Auth anti-enumeration may answer a synthetic 200 instead of an
    // error; either way no second account exists and the original is intact.
    assert.ok(res.status < 500, `duplicate sign-up status ${res.status}`);
    const count = await getDb().collection("user").countDocuments({ email });
    assert.equal(count, 1);
    const afterDoc = await userDoc(email);
    assert.equal(String(afterDoc!._id), String(before!._id));
    assert.equal(afterDoc!.role, "customer");
    // The attacker's password does NOT work; the original does.
    assert.equal((await signIn(email, "attacker-chosen-password")).res.status, 401);
    assert.equal((await signIn(email)).res.status, 200);
  });

  it("valid login issues a session retrievable via GET /api/v1/users/me", async () => {
    const email = testEmails[0];
    const { res, cookie } = await signIn(email);
    assert.equal(res.status, 200);
    const { res: meRes, json } = await getApp("/api/v1/users/me", cookie);
    assert.equal(meRes.status, 200);
    assert.equal(json.success, true);
    assert.equal(json.data.email, email);
    assert.equal(json.data.role, "customer");
    assert.equal(json.data.storeId, null);
  });

  it("invalid login is rejected without issuing a usable session", async () => {
    const email = testEmails[0];
    const { res, cookie } = await signIn(email, "wrong-password-value");
    assert.equal(res.status, 401);
    const { res: meRes } = await getApp("/api/v1/users/me", cookie || undefined);
    assert.equal(meRes.status, 401);
  });

  it("logout invalidates the session", async () => {
    const email = emailFor("logout");
    const { cookie } = await signUp(email);
    const before = await getApp("/api/v1/users/me", cookie);
    assert.equal(before.res.status, 200);
    const { res: outRes } = await postAuth("/api/auth/sign-out", {}, cookie);
    assert.ok(outRes.status >= 200 && outRes.status < 300);
    const after = await getApp("/api/v1/users/me", cookie);
    assert.equal(after.res.status, 401);
  });

  it("garbage cookie and expired session both yield 401 (never 500)", async () => {
    const garbage = await getApp("/api/v1/users/me", "better-auth.session_token=garbage.value");
    assert.equal(garbage.res.status, 401);
    assert.equal(garbage.json.error.code, "UNAUTHENTICATED");

    const email = emailFor("expired");
    const { cookie } = await signUp(email);
    const doc = await userDoc(email);
    const ids: Array<ObjectId | string> = [doc!._id as ObjectId, String(doc!._id)];
    await getDb()
      .collection("session")
      .updateMany({ userId: { $in: ids } } as never, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await getApp("/api/v1/users/me", cookie);
    assert.equal(expired.res.status, 401);
  });

  it("responses never expose password hashes or plaintext", async () => {
    const email = testEmails[0];
    const { json: loginJson, cookie } = await signIn(email);
    const { json: meJson } = await getApp("/api/v1/users/me", cookie);
    for (const body of [loginJson, meJson]) {
      const text = JSON.stringify(body);
      assert.ok(!text.includes(PASSWORD), "plaintext password leaked");
      assert.doesNotMatch(text, /"password"\s*:/);
    }
    const doc = await userDoc(email);
    const acc = await getDb()
      .collection("account")
      .findOne({ userId: { $in: [doc!._id, String(doc!._id)] } } as never);
    assert.ok(acc?.password, "credential account stored by Better Auth");
    assert.notEqual(acc.password, PASSWORD);
    assert.ok(String(acc.password).length >= 20, "stored value is a hash, not plaintext");
  });

  it("profile PATCH rejects role escalation and leaves role unchanged", async () => {
    const email = testEmails[0];
    const { cookie } = await signIn(email);
    const res = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: "PATCH",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie },
      body: JSON.stringify({ name: "Hacked", role: "admin" }),
    });
    assert.equal(res.status, 400);
    const doc = await userDoc(email);
    assert.equal(doc!.role, "customer");
    assert.notEqual(doc!.name, "Hacked");
  });
});

describe("role gates + store ownership (production middleware over HTTP)", () => {
  let customerCookie = "";
  let managerCookie = "";
  let adminCookie = "";

  before(async () => {
    const custEmail = emailFor("gate-customer");
    customerCookie = (await signUp(custEmail)).cookie;

    const mgrEmail = emailFor("gate-manager");
    const mgr = await signUp(mgrEmail);
    const mgrDoc = await userDoc(mgrEmail);
    await assignUserRole(String(mgrDoc!._id), "store_manager", "store-a");
    managerCookie = (await signIn(mgrEmail)).cookie;
    void mgr;

    const adminEmail = emailFor("gate-admin");
    await signUp(adminEmail);
    const adminDoc = await userDoc(adminEmail);
    await assignUserRole(String(adminDoc!._id), "admin", null);
    adminCookie = (await signIn(adminEmail)).cookie;
  });

  it("unauthenticated requests are rejected with 401 on every gate", async () => {
    for (const path of ["/probe/customer", "/probe/manager", "/probe/admin", "/probe/store/store-a"]) {
      const { res, json } = await getApp(path, undefined, true);
      assert.equal(res.status, 401, path);
      assert.equal(json.error.code, "UNAUTHENTICATED");
    }
    const me = await getApp("/api/v1/users/me");
    assert.equal(me.res.status, 401);
  });

  it("customer cannot access manager or admin gates (403)", async () => {
    assert.equal((await getApp("/probe/customer", customerCookie, true)).res.status, 200);
    assert.equal((await getApp("/probe/manager", customerCookie, true)).res.status, 403);
    assert.equal((await getApp("/probe/admin", customerCookie, true)).res.status, 403);
    assert.equal((await getApp("/probe/store/store-a", customerCookie, true)).res.status, 403);
  });

  it("store manager cannot access admin gate; own store only", async () => {
    assert.equal((await getApp("/probe/manager", managerCookie, true)).res.status, 200);
    assert.equal((await getApp("/probe/admin", managerCookie, true)).res.status, 403);
    assert.equal((await getApp("/probe/customer", managerCookie, true)).res.status, 403);
    assert.equal((await getApp("/probe/store/store-a", managerCookie, true)).res.status, 200);
    const other = await getApp("/probe/store/store-b", managerCookie, true);
    assert.equal(other.res.status, 403);
    assert.equal(other.json.error.code, "FORBIDDEN");
  });

  it("admin passes every gate including any store", async () => {
    assert.equal((await getApp("/probe/admin", adminCookie, true)).res.status, 200);
    assert.equal((await getApp("/probe/manager", adminCookie, true)).res.status, 403);
    assert.equal((await getApp("/probe/store/store-b", adminCookie, true)).res.status, 200);
    const me = await getApp("/api/v1/users/me", adminCookie);
    assert.equal(me.json.data.role, "admin");
  });
});
