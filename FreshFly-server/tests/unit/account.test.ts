/**
 * Phase 5 unit tests — pure contracts only (no DB): profile/password/address
 * validators (mass-assignment + field rules), profile DTO whitelist, and the
 * order address snapshot helper. Live behaviour is in tests/integration/account.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const { bdPhone } = await import("../../src/common/address-schema.js");
const { PASSWORD_POLICY } = await import("../../src/common/password-policy.js");
const { updateProfileSchema, changePasswordSchema } = await import("../../src/modules/users/users.validator.js");
const { createAddressSchema, updateAddressSchema, addressIdParamsSchema } = await import(
  "../../src/modules/users/addresses.validator.js"
);
const { checkoutSchema } = await import("../../src/modules/orders/orders.validator.js");
const { toProfileDto } = await import("../../src/modules/users/profile-dto.js");
const { toAddressSnapshot, toAddressDto } = await import("../../src/modules/users/addresses.service.js");

const validAddress = { name: "Asha Begum", phone: "01712345678", street: "House 4, Road 9", city: "Dhaka" };

describe("bd phone", () => {
  it("accepts local and +880 mobile formats", () => {
    assert.equal(bdPhone.parse("01712345678"), "01712345678");
    assert.equal(bdPhone.parse(" +8801912345678 "), "+8801912345678");
  });

  it("rejects non-BD, short, landline and malformed numbers", () => {
    for (const bad of ["12345", "02712345678", "+14155550100", "0171234567", "01012345678", "abc"]) {
      assert.throws(() => bdPhone.parse(bad), undefined, bad);
    }
  });
});

describe("profile update contract (mass-assignment + identity)", () => {
  it("accepts name, phone and clearing phone with null", () => {
    assert.deepEqual(updateProfileSchema.parse({ name: "Rafi" }), { name: "Rafi" });
    assert.deepEqual(updateProfileSchema.parse({ phone: "01712345678" }), { phone: "01712345678" });
    assert.deepEqual(updateProfileSchema.parse({ phone: null }), { phone: null });
  });

  it("rejects an empty update and invalid values", () => {
    assert.throws(() => updateProfileSchema.parse({}));
    assert.throws(() => updateProfileSchema.parse({ name: "   " }));
    assert.throws(() => updateProfileSchema.parse({ phone: "123" }));
    assert.throws(() => updateProfileSchema.parse({ image: "not-a-url" }));
  });

  it("rejects role / storeId / email / emailVerified / status escalation attempts", () => {
    for (const field of [
      { role: "admin" },
      { role: "store_manager" },
      { storeId: "65f000000000000000000001" },
      { email: "x@example.com" },
      { emailVerified: true },
      { status: "active" },
      { id: "65f000000000000000000009" },
    ]) {
      assert.throws(() => updateProfileSchema.parse({ name: "Rafi", ...field }), undefined, JSON.stringify(field));
    }
  });
});

describe("password change contract", () => {
  const good = { currentPassword: "old-password-1", newPassword: "new-password-2" };

  it("accepts a valid change", () => {
    assert.deepEqual(changePasswordSchema.parse(good), good);
  });

  it("enforces the shared password policy and rejects reuse", () => {
    assert.throws(() => changePasswordSchema.parse({ ...good, newPassword: "x".repeat(PASSWORD_POLICY.minLength - 1) }));
    assert.throws(() => changePasswordSchema.parse({ ...good, newPassword: "y".repeat(PASSWORD_POLICY.maxLength + 1) }));
    assert.throws(() => changePasswordSchema.parse({ currentPassword: "same-password-1", newPassword: "same-password-1" }));
    assert.throws(() => changePasswordSchema.parse({ ...good, currentPassword: "" }));
  });

  it("rejects extra keys (e.g. role or userId smuggled into the body)", () => {
    assert.throws(() => changePasswordSchema.parse({ ...good, role: "admin" }));
    assert.throws(() => changePasswordSchema.parse({ ...good, userId: "x" }));
  });
});

describe("address book contract", () => {
  it("requires name, phone, street and city on create", () => {
    for (const key of ["name", "phone", "street", "city"] as const) {
      const { [key]: _omit, ...rest } = validAddress;
      assert.throws(() => createAddressSchema.parse(rest), undefined, `missing ${key}`);
    }
    assert.doesNotThrow(() => createAddressSchema.parse({ ...validAddress, label: "Home", isDefault: true }));
  });

  it("rejects ownership/default smuggling and unknown keys on create", () => {
    assert.throws(() => createAddressSchema.parse({ ...validAddress, userId: "65f000000000000000000001" }));
    assert.throws(() => createAddressSchema.parse({ ...validAddress, _id: "65f000000000000000000001" }));
  });

  it("partial update requires at least one field and cannot change default/owner", () => {
    assert.throws(() => updateAddressSchema.parse({}));
    assert.deepEqual(updateAddressSchema.parse({ city: "Chattogram" }), { city: "Chattogram" });
    assert.throws(() => updateAddressSchema.parse({ isDefault: true }));
    assert.throws(() => updateAddressSchema.parse({ userId: "65f000000000000000000001" }));
    assert.throws(() => updateAddressSchema.parse({ phone: "123" }));
  });

  it("validates address id route params", () => {
    assert.doesNotThrow(() => addressIdParamsSchema.parse({ id: "65f000000000000000000001" }));
    assert.throws(() => addressIdParamsSchema.parse({ id: "not-an-id" }));
  });
});

describe("checkout address source", () => {
  const base = { paymentMethod: "cod", idempotencyKey: "key-12345678" };

  it("accepts exactly one of addressId or inline address", () => {
    assert.doesNotThrow(() => checkoutSchema.parse({ ...base, address: validAddress }));
    assert.doesNotThrow(() => checkoutSchema.parse({ ...base, addressId: "65f000000000000000000001" }));
  });

  it("rejects both, neither, and malformed addressId", () => {
    assert.throws(() => checkoutSchema.parse({ ...base }));
    assert.throws(() => checkoutSchema.parse({ ...base, address: validAddress, addressId: "65f000000000000000000001" }));
    assert.throws(() => checkoutSchema.parse({ ...base, addressId: "bogus" }));
  });
});

describe("profile DTO whitelist", () => {
  it("exposes only the whitelisted profile fields (no hashes, sessions or internal auth fields)", () => {
    const dto = toProfileDto({
      id: "65f000000000000000000001",
      email: "a@example.com",
      name: "A",
      image: null,
      emailVerified: false,
      role: "customer",
      storeId: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      // Simulated leakage candidates — must never appear in the DTO.
      password: "hash",
      sessions: [],
      token: "t",
    } as never);
    assert.deepEqual(Object.keys(dto).sort(), [
      "createdAt", "email", "emailVerified", "id", "image", "name", "phone", "role", "storeId", "updatedAt",
    ]);
    assert.equal(dto.phone, null);
  });
});

describe("order address snapshot (edits/deletes never rewrite history)", () => {
  it("copies delivery fields only — no ids, owner, label or default flag", () => {
    const snap = toAddressSnapshot({
      _id: "65f000000000000000000001",
      userId: "65f000000000000000000002",
      label: "Home",
      isDefault: true,
      name: "Asha",
      phone: "01712345678",
      street: "Road 1",
      apartment: undefined,
      area: "Gulshan",
      city: "Dhaka",
      postalCode: null,
      notes: undefined,
    } as never);
    assert.deepEqual(snap, {
      name: "Asha",
      phone: "01712345678",
      street: "Road 1",
      apartment: null,
      area: "Gulshan",
      city: "Dhaka",
      postalCode: null,
      notes: null,
    });
  });

  it("DTO maps defaults and ids to strings", () => {
    const dto = toAddressDto({
      _id: { toString: () => "65f000000000000000000001" },
      label: undefined,
      name: "Asha",
      phone: "01712345678",
      street: "Road 1",
      city: "Dhaka",
      isDefault: true,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    } as never);
    assert.equal(dto.id, "65f000000000000000000001");
    assert.equal(dto.label, null);
    assert.equal(dto.isDefault, true);
  });
});
