import { z } from "zod";

const objectIdString = z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid id");

/**
 * Admin coupon create. Exactly one value field must match the type:
 * fixed → valuePoisha (int poisha > 0); percent → valuePercent (int 1–100).
 * `usedCount` is never client-settable (strict).
 */
export const createCouponSchema = z
  .object({
    code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, "Invalid coupon code"),
    type: z.enum(["fixed", "percent"]),
    valuePoisha: z.number().int().min(1).max(100_000_000).optional(),
    valuePercent: z.number().int().min(1).max(100).optional(),
    maxDiscountPoisha: z.number().int().min(1).max(100_000_000).nullable().optional(),
    minSubtotalPoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional(),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
    applicableProductIds: z.array(objectIdString).max(100).optional(),
    applicableStoreIds: z.array(objectIdString).max(100).optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.type === "fixed"
        ? v.valuePoisha !== undefined && v.valuePercent === undefined
        : v.valuePercent !== undefined && v.valuePoisha === undefined,
    { message: "Provide exactly the value field matching the coupon type" },
  )
  .refine((v) => !v.startsAt || !v.endsAt || new Date(v.endsAt) > new Date(v.startsAt), {
    message: "endsAt must be after startsAt",
  });

/** Admin update: mutable fields only; code/type immutable (create a new coupon instead). */
export const updateCouponSchema = z
  .object({
    valuePoisha: z.number().int().min(1).max(100_000_000).nullable().optional(),
    valuePercent: z.number().int().min(1).max(100).nullable().optional(),
    maxDiscountPoisha: z.number().int().min(1).max(100_000_000).nullable().optional(),
    minSubtotalPoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional(),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
    applicableProductIds: z.array(objectIdString).max(100).optional(),
    applicableStoreIds: z.array(objectIdString).max(100).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const validateCouponBodySchema = z.object({ code: z.string().trim().min(1).max(40) }).strict();

export const applyCouponBodySchema = validateCouponBodySchema;

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
