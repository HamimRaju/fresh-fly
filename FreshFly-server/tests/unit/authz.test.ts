import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

// NOTE: this file intentionally imports only dependency-free modules
// (roles, authorize guards, profile DTO, validators, bootstrap guard) so no
// Mongo client/auth instance is opened and the process exits cleanly.

const { ApiError } = await import("../../src/common/api-error.js");
const { DEFAULT_ROLE, isRole, normalizeRole, ROLES } = await import("../../src/common/roles.js");
const {
  requireRole,
  requireCustomer,
  requireStoreManager,
  requireAdmin,
  canAccessStore,
  assertCanAccessStore,
  canAccessOwnResource,
  assertCanAccessOwnResource,
  scopedStoreId,
} = await import("../../src/middlewares/authorize.js");
const { toProfileDto } = await import("../../src/modules/users/profile-dto.js");
const { updateProfileSchema } = await import("../../src/modules/users/users.validator.js");
const { evaluateBootstrap, MIN_BOOTSTRAP_PASSWORD_LENGTH } = await import(
  "../../src/scripts/bootstrap-guard.js"
);

type FakeReq = { authUser?: unknown };

function runMiddleware(mw: unknown, req: FakeReq) {
  let nextArg: unknown;
  let called = false;
  (mw as (r: unknown, s: unknown, n: (e?: unknown) => void) => void)(req, {}, (e?: unknown) => {
    called = true;
    nextArg = e;
  });
  return { called, nextArg };
}

function user(overrides: Record<string, unknown> = {}) {
  return {
    id: "u1",
    email: "a@example.com",
    name: "A",
    image: null,
    emailVerified: false,
    role: "customer",
    storeId: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

describe("role vocabulary", () => {
  it("contains exactly customer/store_manager/admin with customer default", () => {
    assert.deepEqual([...ROLES], ["customer", "store_manager", "admin"]);
    assert.equal(DEFAULT_ROLE, "customer");
    assert.equal(isRole("admin"), true);
    assert.equal(isRole("superuser"), false);
    assert.equal(isRole(undefined), false);
  });

  it("normalizes unknown/missing roles to least-privileged customer", () => {
    assert.equal(normalizeRole("store_manager"), "store_manager");
    assert.equal(normalizeRole("admin"), "admin");
    assert.equal(normalizeRole("ADMIN"), "customer");
    assert.equal(normalizeRole(undefined), "customer");
    assert.equal(normalizeRole(null), "customer");
    assert.equal(normalizeRole({ role: "admin" }), "customer");
  });
});

describe("requireRole gates", () => {
  it("rejects unauthenticated requests with 401 UNAUTHENTICATED", () => {
    const { nextArg } = runMiddleware(requireAdmin, {});
    assert.ok(nextArg instanceof ApiError);
    assert.equal((nextArg as InstanceType<typeof ApiError>).status, 401);
    assert.equal((nextArg as InstanceType<typeof ApiError>).code, "UNAUTHENTICATED");
  });

  it("rejects wrong role with 403 FORBIDDEN (customer→admin/manager, manager→admin)", () => {
    for (const mw of [requireAdmin, requireStoreManager]) {
      const { nextArg } = runMiddleware(mw, { authUser: user() });
      assert.equal((nextArg as InstanceType<typeof ApiError>).status, 403);
    }
    const mgrToAdmin = runMiddleware(requireAdmin, {
      authUser: user({ role: "store_manager", storeId: "s1" }),
    });
    assert.equal((mgrToAdmin.nextArg as InstanceType<typeof ApiError>).status, 403);
  });

  it("allows matching roles", () => {
    assert.equal(runMiddleware(requireCustomer, { authUser: user() }).nextArg, undefined);
    assert.equal(
      runMiddleware(requireStoreManager, {
        authUser: user({ role: "store_manager", storeId: "s1" }),
      }).nextArg,
      undefined,
    );
    assert.equal(
      runMiddleware(requireAdmin, { authUser: user({ role: "admin" }) }).nextArg,
      undefined,
    );
    assert.equal(
      runMiddleware(requireRole("admin", "store_manager"), {
        authUser: user({ role: "store_manager", storeId: "s1" }),
      }).nextArg,
      undefined,
    );
  });
});

describe("store ownership helpers", () => {
  const mgr = user({ role: "store_manager", storeId: "store-a" });
  const mgrNoStore = user({ role: "store_manager", storeId: null });
  const admin = user({ role: "admin" });
  const customer = user();

  it("admin accesses any store; manager only own; customer none", () => {
    assert.equal(canAccessStore(admin as never, "store-b"), true);
    assert.equal(canAccessStore(mgr as never, "store-a"), true);
    assert.equal(canAccessStore(mgr as never, "store-b"), false);
    assert.equal(canAccessStore(mgrNoStore as never, "store-a"), false);
    assert.equal(canAccessStore(customer as never, "store-a"), false);
  });

  it("assertCanAccessStore throws 403 for another manager's store", () => {
    assert.throws(
      () => assertCanAccessStore(mgr as never, "store-b"),
      (err: unknown) => err instanceof ApiError && err.status === 403,
    );
    assertCanAccessStore(mgr as never, "store-a"); // no throw
    assertCanAccessStore(admin as never, "store-b"); // no throw
  });

  it("scopedStoreId never trusts a requested store for managers", () => {
    assert.equal(scopedStoreId(mgr as never), "store-a");
    assert.equal(scopedStoreId(admin as never), null);
    assert.equal(scopedStoreId(customer as never), null);
  });

  it("own-resource checks: owner or admin only", () => {
    assert.equal(canAccessOwnResource(customer as never, "u1"), true);
    assert.equal(canAccessOwnResource(customer as never, "someone-else"), false);
    assert.equal(canAccessOwnResource(admin as never, "someone-else"), true);
    assert.throws(() => assertCanAccessOwnResource(customer as never, "x"), ApiError);
  });
});

describe("profile DTO + validator", () => {
  it("DTO exposes only whitelisted fields (no hashes/secrets)", () => {
    const dto = toProfileDto(user({ password: "plain", token: "t" }) as never);
    assert.deepEqual(Object.keys(dto).sort(), [
      "createdAt",
      "email",
      "emailVerified",
      "id",
      "image",
      "name",
      "phone",
      "role",
      "storeId",
      "updatedAt",
    ]);
    assert.doesNotMatch(JSON.stringify(dto), /password|secret|token/i);
  });

  it("update schema rejects privileged-field injection (strict)", () => {
    assert.equal(updateProfileSchema.safeParse({ name: "New" }).success, true);
    for (const body of [
      { name: "X", role: "admin" },
      { role: "store_manager" },
      { storeId: "s1" },
      { email: "evil@example.com" },
      { emailVerified: true },
      {},
    ]) {
      assert.equal(updateProfileSchema.safeParse(body).success, false, JSON.stringify(body));
    }
  });
});

describe("admin bootstrap guard", () => {
  it("refuses when any admin already exists (no repeated bootstrap)", () => {
    const d = evaluateBootstrap({
      hasAdmin: true,
      email: "op@example.com",
      password: "x".repeat(MIN_BOOTSTRAP_PASSWORD_LENGTH + 4),
    });
    assert.equal(d.ok, false);
  });

  it("refuses missing/invalid email and weak/missing password", () => {
    assert.equal(evaluateBootstrap({ hasAdmin: false }).ok, false);
    assert.equal(evaluateBootstrap({ hasAdmin: false, email: "nope", password: "longenoughpassword" }).ok, false);
    assert.equal(
      evaluateBootstrap({ hasAdmin: false, email: "op@example.com", password: "short" }).ok,
      false,
    );
    assert.equal(
      evaluateBootstrap({
        hasAdmin: false,
        email: "op@example.com",
        password: "x".repeat(MIN_BOOTSTRAP_PASSWORD_LENGTH),
      }).ok,
      true,
    );
  });

  it("refusal reasons never echo the password", () => {
    const secret = "do-not-echo-this-password";
    const d = evaluateBootstrap({ hasAdmin: true, email: "op@example.com", password: secret });
    assert.doesNotMatch(d.reason ?? "", new RegExp(secret));
  });
});
