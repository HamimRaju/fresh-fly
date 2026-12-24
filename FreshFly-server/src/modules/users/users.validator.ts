import { z } from "zod";
import { PASSWORD_POLICY } from "../../common/password-policy.js";
import { bdPhone } from "../../common/address-schema.js";

/**
 * Profile update contract. `.strict()` rejects unknown fields — including
 * privileged or identity fields a client might inject (`role`, `storeId`,
 * `email`, `emailVerified`, `status`): the request fails validation (400)
 * instead of silently persisting or ignoring an escalation attempt.
 * Email changes are not supported until a verified change-email flow exists
 * (requires the mail provider, Phase 9 / D3).
 */
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    /** Profile-only field. `null` clears it. */
    phone: bdPhone.nullable().optional(),
    image: z.string().trim().max(2048).url().nullable().optional(),
  })
  .strict()
  .refine((value) => value.name !== undefined || value.phone !== undefined || value.image !== undefined, {
    message: "At least one updatable field is required",
  });

/** Password change: current password required; Better Auth performs the hashing/verification. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(PASSWORD_POLICY.maxLength),
    newPassword: z.string().min(PASSWORD_POLICY.minLength).max(PASSWORD_POLICY.maxLength),
  })
  .strict()
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "New password must differ from the current password",
    path: ["newPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
