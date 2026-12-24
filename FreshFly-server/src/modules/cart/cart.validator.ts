import { z } from "zod";

const productId = z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid productId");

/** Strict: client prices/discounts/totals/storeIds are rejected, never trusted. */
export const addCartItemSchema = z
  .object({
    productId,
    quantity: z.number().int().min(1).max(1_000_000).default(1),
  })
  .strict();

/** quantity=0 removes the line (API_SPEC §6). */
export const updateCartItemSchema = z
  .object({
    quantity: z.number().int().min(0).max(1_000_000),
  })
  .strict();

export const applyCouponSchema = z.object({ code: z.string().trim().min(1).max(40) }).strict();

/** Guest-cart merge on login (business §3): sum quantities, capped at availability, conflicts reported. */
export const mergeCartSchema = z
  .object({
    items: z
      .array(z.object({ productId, quantity: z.number().int().min(1).max(1_000_000) }).strict())
      .min(1)
      .max(100),
  })
  .strict();

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type MergeCartInput = z.infer<typeof mergeCartSchema>;
