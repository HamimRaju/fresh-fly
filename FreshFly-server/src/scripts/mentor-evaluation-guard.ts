/**
 * Pure mentor-evaluation bootstrap guard (no imports — unit-testable without
 * a database or auth instance). Used by scripts/bootstrap-mentor-accounts.ts
 * before any write. Passwords arrive only via server-side environment and
 * are never echoed in decisions/logs.
 */

export const MENTOR_ADMIN_EMAIL = "rajuadmin@gmail.com";
export const MENTOR_MANAGER_EMAIL = "rajumanager@gmail.com";
export const MENTOR_BOOTSTRAP_CONFIRM_VALUE = "CREATE_MENTOR_ACCOUNTS";
export const MIN_MENTOR_PASSWORD_LENGTH = 8;

export interface MentorBootstrapInput {
  confirm?: string;
  adminPassword?: string;
  managerPassword?: string;
  storeId?: string;
  adminExists: boolean;
  managerExists: boolean;
  storeExists: boolean;
  storeHasManager: boolean;
}

export interface MentorBootstrapDecision {
  ok: boolean;
  /** Safe, generic reason — never echoes credentials. */
  reason?: string;
}

/**
 * Refuse unless every precondition holds. In particular: both mentor
 * accounts must be absent (no duplicates, no overwrites — a re-run after
 * success is therefore refused, which disables the one-time mechanism),
 * the target store must exist and have no manager yet, both passwords
 * must satisfy the minimum length, and the operator must supply the
 * explicit confirmation value.
 *
 * Password rule is length-only by design: at least
 * MIN_MENTOR_PASSWORD_LENGTH characters, with no uppercase, lowercase,
 * digit, or special-character composition requirements at this layer.
 * Better Auth's own policy (PASSWORD_POLICY: 8-128 chars) still applies
 * unchanged at sign-up — this guard's minimum deliberately matches it
 * for these two preconfigured evaluation accounts and never bypasses
 * it. All other server-side bootstrap paths keep their own minimums.
 */
export function evaluateMentorBootstrap(input: MentorBootstrapInput): MentorBootstrapDecision {
  if (input.confirm !== MENTOR_BOOTSTRAP_CONFIRM_VALUE) {
    return { ok: false, reason: "Mentor bootstrap confirmation is missing or incorrect" };
  }
  if (input.adminExists || input.managerExists) {
    return {
      ok: false,
      reason: "A mentor account already exists; bootstrap is disabled and nothing was overwritten",
    };
  }
  if (!input.storeId || !/^[a-f\d]{24}$/i.test(input.storeId)) {
    return { ok: false, reason: "MENTOR_STORE_ID is missing or invalid" };
  }
  if (!input.storeExists) {
    return { ok: false, reason: "MENTOR_STORE_ID does not refer to an existing store" };
  }
  if (input.storeHasManager) {
    return { ok: false, reason: "Target store already has a manager; refusing to reassign it" };
  }
  if (!input.adminPassword || input.adminPassword.length < MIN_MENTOR_PASSWORD_LENGTH) {
    return {
      ok: false,
      reason: `MENTOR_ADMIN_PASSWORD must be at least ${MIN_MENTOR_PASSWORD_LENGTH} characters`,
    };
  }
  if (!input.managerPassword || input.managerPassword.length < MIN_MENTOR_PASSWORD_LENGTH) {
    return {
      ok: false,
      reason: `MENTOR_MANAGER_PASSWORD must be at least ${MIN_MENTOR_PASSWORD_LENGTH} characters`,
    };
  }
  return { ok: true };
}
