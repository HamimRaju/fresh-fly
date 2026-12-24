import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCreateAddressBody, buildProfilePatch, buildUpdateAddressBody,
  createAddress, fetchAddresses, fetchProfile, isValidServerBdPhone,
  setDefaultAddress, updateProfile, type ProfileDto,
} from "../profile-api";

const profile: ProfileDto = {
  id: "u1", email: "a@b.com", name: "Alex Morgan", phone: "01711234567",
  image: null, emailVerified: true, role: "customer", storeId: null,
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-12-14T00:00:00.000Z",
};

const form = {
  label: "Home", name: " Alex Morgan ", phone: "+880 1711-234567",
  apartment: " Floor 3 ", street: " House 12, Road 7 ", area: " Dhanmondi ",
  city: "Dhaka", postalCode: "1205", notes: " Call on arrival ",
};

afterEach(() => vi.unstubAllGlobals());

function stubFetchOk(body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify({ success: true, data: body }), {
    status: 200, headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("isValidServerBdPhone (exact server regex after stripping separators)", () => {
  it("accepts 01… and +8801… forms, rejects spaced/server-invalid numbers", () => {
    expect(isValidServerBdPhone("01711234567")).toBe(true);
    expect(isValidServerBdPhone("+880 1711-234567")).toBe(true);
    expect(isValidServerBdPhone("8801711234567")).toBe(false); // no leading + or 0 → server rejects
    expect(isValidServerBdPhone("01211234567")).toBe(false);
    expect(isValidServerBdPhone("")).toBe(false);
  });
});

describe("buildProfilePatch (strict schema: name/phone/image only)", () => {
  it("emits only changed allowed fields — never email/role/storeId", () => {
    const patch = buildProfilePatch(profile, { name: "Alex Morgan", phone: "01711234567", photoUrl: "" });
    expect(patch).toBeNull();
    const changed = buildProfilePatch(profile, { name: "Alex R. Morgan", phone: "", photoUrl: "https://x.co/a.jpg" });
    expect(changed).toEqual({ name: "Alex R. Morgan", phone: null, image: "https://x.co/a.jpg" });
    expect(Object.keys(changed ?? {})).not.toContain("email");
  });
});

describe("address body builders", () => {
  it("create: trims, normalizes phone, omits blanks, optionally sets default", () => {
    expect(buildCreateAddressBody(form, true)).toEqual({
      label: "Home", name: "Alex Morgan", phone: "+8801711234567",
      street: "House 12, Road 7", city: "Dhaka", apartment: "Floor 3",
      area: "Dhanmondi", postalCode: "1205", notes: "Call on arrival", isDefault: true,
    });
    const minimal = buildCreateAddressBody({ ...form, apartment: "", area: "", postalCode: "", notes: "" }, false);
    expect(minimal).not.toHaveProperty("apartment");
    expect(minimal).not.toHaveProperty("isDefault");
  });
  it("update: never sends isDefault (server update schema rejects it)", () => {
    const body = buildUpdateAddressBody(form);
    expect(body).not.toHaveProperty("isDefault");
  });
});

describe("profile/address endpoints via centralized client", () => {
  it("GET/PATCH users/me use exact paths and credentialed fetch", async () => {
    const fn = stubFetchOk(profile);
    await fetchProfile();
    await updateProfile({ name: "New Name" });
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain("/api/v1/users/me");
    expect(calls[0][1].credentials).toBe("include");
    expect(calls[1][1].method).toBe("PATCH");
    expect(calls[1][1].body).toBe(JSON.stringify({ name: "New Name" }));
  });
  it("addresses: list/create/default hit the real nested routes", async () => {
    const fn = stubFetchOk([]);
    await fetchAddresses();
    await createAddress(buildCreateAddressBody(form, false));
    await setDefaultAddress("64b000000000000000000001");
    const calls = fn.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain("/api/v1/users/me/addresses");
    expect(calls[1][0]).toContain("/api/v1/users/me/addresses");
    expect(calls[1][1].method).toBe("POST");
    expect(calls[2][0]).toContain("/api/v1/users/me/addresses/64b000000000000000000001/default");
    expect(calls[2][1].method).toBe("POST");
  });
});
