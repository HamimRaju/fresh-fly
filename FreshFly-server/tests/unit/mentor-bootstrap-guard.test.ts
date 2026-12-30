import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

// NOTE: dependency-free guard only (same pattern as authz.test.ts) — no
// Mongo client/auth instance is opened and the process exits cleanly.

const {
  evaluateMentorBootstrap,
  MENTOR_BOOTSTRAP_CONFIRM_VALUE,
  MIN_MENTOR_PASSWORD_LENGTH,
} = await import("../../src/scripts/mentor-evaluation-guard.js");

const STRONG = "x".repeat(MIN_MENTOR_PASSWORD_LENGTH);
const STORE_ID = "0123456789abcdef01234567";

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    confirm: MENTOR_BOOTSTRAP_CONFIRM_VALUE,
    adminPassword: STRONG,
    managerPassword: STRONG,
    storeId: STORE_ID,
    adminExists: false,
    managerExists: false,
    storeExists: true,
    storeHasManager: false,
    ...overrides,
  };
}

describe("mentor evaluation bootstrap guard", () => {
  it("accepts a fully valid preflight", () => {
    assert.equal(evaluateMentorBootstrap(validInput()).ok, true);
  });

  it("refuses without the exact confirmation value", () => {
    assert.equal(evaluateMentorBootstrap(validInput({ confirm: undefined })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ confirm: "yes" })).ok, false);
  });

  it("refuses when either mentor account already exists (no overwrite, one-time disable)", () => {
    assert.equal(evaluateMentorBootstrap(validInput({ adminExists: true })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ managerExists: true })).ok, false);
  });

  it("refuses a missing/invalid store id, a missing store, or a store that already has a manager", () => {
    assert.equal(evaluateMentorBootstrap(validInput({ storeId: undefined })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ storeId: "not-an-id" })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ storeExists: false })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ storeHasManager: true })).ok, false);
  });

  it("enforces an 8-character minimum: 7 rejected, 8–11 accepted", () => {
    assert.equal(MIN_MENTOR_PASSWORD_LENGTH, 8);
    for (const length of [8, 9, 10, 11]) {
      const password = "a".repeat(length);
      assert.equal(
        evaluateMentorBootstrap(validInput({ adminPassword: password, managerPassword: password }))
          .ok,
        true,
        `length ${length} should be accepted`,
      );
    }
    // One character below the minimum is refused for either account,
    // regardless of composition.
    assert.equal(
      evaluateMentorBootstrap(
        validInput({ adminPassword: "Abcdef1", managerPassword: "abcdefgh" }),
      ).ok,
      false,
    );
    assert.equal(
      evaluateMentorBootstrap(
        validInput({ adminPassword: "abcdefgh", managerPassword: "Abcdef1" }),
      ).ok,
      false,
    );
  });

  it("imposes no composition rules: length ≥8 is sufficient (no upper/lower/digit/special required)", () => {
    const lowercaseOnly = "abcdefgh"; // 8 lowercase only
    const digitsOnly = "12345678"; // 8 digits only
    const symbolsOnly = "!@#$%^&*"; // 8 symbols only
    assert.equal(
      evaluateMentorBootstrap(
        validInput({ adminPassword: lowercaseOnly, managerPassword: digitsOnly }),
      ).ok,
      true,
    );
    assert.equal(
      evaluateMentorBootstrap(
        validInput({ adminPassword: symbolsOnly, managerPassword: lowercaseOnly }),
      ).ok,
      true,
    );
  });

  it("refuses weak or missing passwords for either account", () => {
    assert.equal(evaluateMentorBootstrap(validInput({ adminPassword: "short" })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ adminPassword: undefined })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ managerPassword: "short" })).ok, false);
    assert.equal(evaluateMentorBootstrap(validInput({ managerPassword: undefined })).ok, false);
  });

  it("refusal reasons never echo passwords", () => {
    const secret = "do-not-echo-this-password";
    const d = evaluateMentorBootstrap(validInput({ adminExists: true, adminPassword: secret }));
    assert.doesNotMatch(d.reason ?? "", new RegExp(secret));
    const d2 = evaluateMentorBootstrap(validInput({ managerPassword: secret, storeExists: false }));
    assert.doesNotMatch(d2.reason ?? "", new RegExp(secret));
  });
});
