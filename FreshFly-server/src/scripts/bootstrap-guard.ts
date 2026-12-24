/**
 * Pure admin-bootstrap guard (no imports — unit-testable without a database
 * or auth instance). Used by scripts/bootstrap-admin.ts before any write.
 */
export const MIN_BOOTSTRAP_PASSWORD_LENGTH = 12;

export interface BootstrapDecision {
  ok: boolean;
  /** Safe, generic reason — never echoes credentials. */
  reason?: string;
}

/** Refuse unless: no admin exists yet, email present/valid, password ≥12 chars. */
export function evaluateBootstrap(input: {
  hasAdmin: boolean;
  email?: string;
  password?: string;
}): BootstrapDecision {
  if (input.hasAdmin) {
    return { ok: false, reason: "An admin account already exists; bootstrap is disabled" };
  }
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return { ok: false, reason: "ADMIN_BOOTSTRAP_EMAIL is missing or invalid" };
  }
  if (!input.password || input.password.length < MIN_BOOTSTRAP_PASSWORD_LENGTH) {
    return {
      ok: false,
      reason: `ADMIN_BOOTSTRAP_PASSWORD must be at least ${MIN_BOOTSTRAP_PASSWORD_LENGTH} characters`,
    };
  }
  return { ok: true };
}
