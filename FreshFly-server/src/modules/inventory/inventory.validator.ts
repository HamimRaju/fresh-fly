import { z } from "zod";

export const inventoryListQuerySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    category: z.string().trim().max(100).optional(),
    status: z.enum(["active", "draft", "archived"]).optional(),
    lowStock: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => value.lowStock !== true || value.status === undefined || value.status === "active", {
    message: "lowStock=true can only be combined with active status",
  });

export const stockAdjustmentSchema = z
  .object({
    delta: z.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0),
    reason: z.string().trim().min(3).max(250),
  })
  .strict();

export const adjustmentListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const inventoryProductParamsSchema = z
  .object({ productId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();

export type InventoryListQuery = z.infer<typeof inventoryListQuerySchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
