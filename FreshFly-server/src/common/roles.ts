/**
 * Server-owned role vocabulary (Step 03 Phase 1).
 * Roles are assigned only by trusted server-side paths (public signup →
 * customer; admin operations; operator bootstrap). Client input can never
 * set them — see `user.additionalFields` in integrations/better-auth/auth.ts.
 */
export const ROLES = ["customer", "store_manager", "admin"] as const;

export type Role = (typeof ROLES)[number];

export const DEFAULT_ROLE: Role = "customer";

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/**
 * Fail-safe normalization for roles read from storage/session data:
 * anything unrecognized (missing on legacy rows, tampered values) degrades
 * to the least-privileged role instead of throwing or trusting it.
 */
export function normalizeRole(value: unknown): Role {
  return isRole(value) ? value : DEFAULT_ROLE;
}
