import { APIError } from "better-auth/api";
import { fromNodeHeaders } from "better-auth/node";
import { ObjectId } from "mongodb";
import { ApiError } from "../../common/api-error.js";
import { getDb } from "../../config/db.js";
import { auth } from "../../integrations/better-auth/auth.js";
import type { ChangePasswordInput, UpdateProfileInput } from "./users.validator.js";

export { toProfileDto, type ProfileDto } from "./profile-dto.js";

/**
 * Users service (Phase 5): own profile + password. Profile and password
 * mutations go through Better Auth's own endpoints so hashing, session
 * handling and field filtering stay owned by the auth library (no custom
 * password or session logic here).
 */

/**
 * Re-read the caller's user record after a profile write. Better Auth's
 * updateUser returns only a status flag, so the response is built from storage.
 */
export async function getOwnUserRecord(userId: string): Promise<Record<string, unknown>> {
  const doc = await getDb().collection("user").findOne({ _id: new ObjectId(userId) });
  if (!doc) throw ApiError.unauthenticated();
  return { ...doc, id: String(doc._id) };
}

/**
 * Update the caller's own permitted profile fields via Better Auth.
 * `role`/`storeId` cannot be changed here: the validator rejects them and
 * auth.ts strips them from every user update (defense in depth).
 */
export async function updateOwnProfile(
  headers: import("node:http").IncomingHttpHeaders,
  input: UpdateProfileInput,
): Promise<void> {
  await auth.api.updateUser({
    body: {
      name: input.name,
      image: input.image,
      // `null` clears the phone; Better Auth stores strings, so clear to "".
      ...(input.phone !== undefined ? { phone: input.phone ?? "" } : {}),
    },
    headers: fromNodeHeaders(headers),
  });
}

/** Map Better Auth failures to the standard API error vocabulary (no auth internals leak). */
function mapAuthError(err: unknown): unknown {
  if (!(err instanceof APIError)) return err;
  const code = (err.body as { code?: string } | undefined)?.code;
  if (code === "INVALID_PASSWORD") return ApiError.validation("Current password is incorrect");
  if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
    return ApiError.conflict("This account has no password to change (it signs in with Google)");
  }
  if (err.statusCode === 401) return ApiError.unauthenticated();
  if (err.statusCode === 403) return ApiError.forbidden();
  if (err.statusCode === 400) return ApiError.validation("Password does not meet requirements");
  return ApiError.internal();
}

/**
 * Change the caller's password through Better Auth, revoking all other
 * sessions. Better Auth issues a fresh session cookie for the current device;
 * the returned Set-Cookie headers are forwarded to the client so the caller
 * stays signed in. Returns the Set-Cookie values to forward.
 */
export async function changeOwnPassword(
  headers: import("node:http").IncomingHttpHeaders,
  input: ChangePasswordInput,
): Promise<string[]> {
  try {
    const result = await auth.api.changePassword({
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: true,
      },
      headers: fromNodeHeaders(headers),
      returnHeaders: true,
    });
    return result.headers.getSetCookie();
  } catch (err) {
    throw mapAuthError(err);
  }
}
