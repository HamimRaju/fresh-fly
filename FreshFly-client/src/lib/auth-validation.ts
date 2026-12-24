/**
 * Client-side auth form validation — copy and rules mirror the approved
 * Stitch auth screens and the "Authentication UI States" spec board
 * (sections A/B). Server-side validation in Better Auth stays authoritative.
 */

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return "Please enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "Enter a valid email address.";
  }
  return undefined;
}

/** Sign-in only requires a non-short password (existing accounts). */
export function validateSignInPassword(password: string): string | undefined {
  if (password.length < 6) return "Password must be at least 6 characters.";
  return undefined;
}

export interface PasswordChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
}

export function passwordChecks(password: string): PasswordChecks {
  return {
    // Mirrors the server's emailAndPassword.minPasswordLength (8) so a
    // password the form accepts is never rejected by Better Auth.
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
  };
}

/** Registration password — first failing rule, per the UI-states spec copy. */
export function validatePassword(password: string): string | undefined {
  const checks = passwordChecks(password);
  if (!checks.length) return "Password must be at least 8 characters.";
  if (!checks.upper) return "Include at least one uppercase letter.";
  if (!checks.lower) return "Include at least one lowercase letter.";
  return undefined;
}

export function validateName(name: string): string | undefined {
  if (!name.trim()) return "Please enter your full name.";
  return undefined;
}

/** Optional field: empty is valid, otherwise must be an http(s) URL. */
export function validatePhotoUrl(photoUrl: string): string | undefined {
  const value = photoUrl.trim();
  if (value && !/^https?:\/\/.+/i.test(value)) {
    return "Enter a valid URL starting with http:// or https://.";
  }
  return undefined;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword || confirmPassword !== password) {
    return "Passwords do not match.";
  }
  return undefined;
}

/** Account-type labels exactly as shown in the Stitch RoleSelector. */
export type AccountRole = "Normal User" | "Store Manager";

export function validateRole(role: AccountRole | null): string | undefined {
  if (!role) return "Select an account type to continue.";
  return undefined;
}
