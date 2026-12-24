import { describe, expect, it } from "vitest";
import {
  passwordChecks,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
  validateSignInPassword,
} from "../auth-validation";

describe("validateEmail", () => {
  it("rejects empty and malformed addresses", () => {
    expect(validateEmail("")).toMatch(/enter your email/);
    expect(validateEmail("not-an-email")).toMatch(/valid email/);
  });
  it("accepts a normal address (trimmed)", () => {
    expect(validateEmail("  a@b.com ")).toBeUndefined();
  });
});

describe("password rules", () => {
  it("reports each failing registration rule in order", () => {
    expect(validatePassword("abc")).toMatch(/at least 8/);
    // 6–7 chars pass the old UI rule but are rejected by the server (min 8).
    expect(validatePassword("Abcdef")).toMatch(/at least 8/);
    expect(validatePassword("abcdefgh")).toMatch(/uppercase/);
    expect(validatePassword("ABCDEFGH")).toMatch(/lowercase/);
    expect(validatePassword("Abcdefgh")).toBeUndefined();
  });
  it("passwordChecks mirrors the rules", () => {
    expect(passwordChecks("Abcdefgh")).toEqual({ length: true, upper: true, lower: true });
    expect(passwordChecks("Abcdef")).toEqual({ length: false, upper: true, lower: true });
    expect(passwordChecks("abc")).toEqual({ length: false, upper: false, lower: true });
  });
  it("sign-in only requires length", () => {
    expect(validateSignInPassword("abcdef")).toBeUndefined();
    expect(validateSignInPassword("abc")).toMatch(/at least 6/);
  });
  it("confirm must match", () => {
    expect(validateConfirmPassword("Abcdef", "Abcdeg")).toMatch(/do not match/);
    expect(validateConfirmPassword("Abcdef", "Abcdef")).toBeUndefined();
  });
});

describe("validateName", () => {
  it("rejects blank names", () => {
    expect(validateName("   ")).toMatch(/full name/);
    expect(validateName("Alex")).toBeUndefined();
  });
});
