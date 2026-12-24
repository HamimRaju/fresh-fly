import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_ATTEMPT_STATUSES, PAYMENT_STATUSES } from "../orders/state-machine.js";

const objectId = z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid id");
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  });

export const adminUserListSchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    role: z.enum(["customer", "store_manager", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const adminUserUpdateSchema = z
  .object({
    role: z.enum(["customer", "store_manager", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
  })
  .strict()
  .refine((value) => value.role !== undefined || value.status !== undefined, {
    message: "At least one field is required",
  });

export const adminOrderListSchema = z
  .object({
    q: z.string().trim().max(64).optional(),
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    paymentMethod: z.enum(["cod", "sslcommerz"]).optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from and to must be provided together",
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from must be on or before to",
  });

export const adminOrderStatusSchema = z
  .object({ status: z.enum(ORDER_STATUSES) })
  .strict();

export const adminPaymentListSchema = z
  .object({
    q: z.string().trim().max(64).optional(),
    status: z.enum(PAYMENT_ATTEMPT_STATUSES).optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from and to must be provided together",
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from must be on or before to",
  });

export const adminReportQuerySchema = z
  .object({ from: dateOnly, to: dateOnly })
  .strict()
  .refine((value) => value.from <= value.to, { message: "from must be on or before to" });

export const adminReviewListSchema = z
  .object({
    productId: objectId.optional(),
    userId: objectId.optional(),
    minRating: z.coerce.number().int().min(1).max(5).optional(),
    maxRating: z.coerce.number().int().min(1).max(5).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => value.minRating === undefined || value.maxRating === undefined || value.minRating <= value.maxRating, {
    message: "minRating must be <= maxRating",
  });

export const adminAuditQuerySchema = z
  .object({
    actorId: objectId.optional(),
    action: z.string().trim().min(1).max(100).optional(),
    targetType: z.string().trim().min(1).max(50).optional(),
    targetId: z.string().trim().min(1).max(100).optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => Boolean(value.from) === Boolean(value.to), {
    message: "from and to must be provided together",
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from must be on or before to",
  });

export const adminDeliveryConfigSchema = z
  .object({
    standardFeePoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    expressFeePoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    coverageAreas: z.array(z.string().trim().min(1).max(100)).max(200).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" });

export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;
export type AdminDeliveryConfigInput = z.infer<typeof adminDeliveryConfigSchema>;
