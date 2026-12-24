import { z } from "zod";
import { addressFieldsShape } from "../../common/address-schema.js";

/** Route param: malformed ids → 400 (cross-user or missing ids → 404 in the service). */
export const addressIdParamsSchema = z
  .object({ id: z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid address id") })
  .strict();

const label = z.string().trim().min(1).max(40);

/** Create: `isDefault` may be requested; the first address is always the default. */
export const createAddressSchema = z
  .object({
    label: label.optional(),
    ...addressFieldsShape,
    isDefault: z.boolean().optional(),
  })
  .strict();

/**
 * Partial update. `isDefault` and ownership fields are deliberately absent —
 * the default flag changes only through the dedicated `/:id/default` action,
 * so a patch can never silently move or clear the default.
 */
export const updateAddressSchema = z
  .object({
    label: label.optional(),
    ...addressFieldsShape,
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one address field is required" });

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
