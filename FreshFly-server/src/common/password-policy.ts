/**
 * Password length policy shared by the Better Auth config (server-side source
 * of truth) and request validation for account password changes. Dependency-free
 * so it can be imported by validators and unit tests without booting auth.
 */
export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 128,
} as const;
