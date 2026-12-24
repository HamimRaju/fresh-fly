import { z } from "zod";
import { ORDER_STATUSES } from "../orders/state-machine.js";

export const emptyQuerySchema = z.object({}).strict();

export const storeOrderListQuerySchema = z
  .object({
    q: z.string().trim().max(64).optional(),
    status: z.enum(ORDER_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const storeOrderParamsSchema = z
  .object({
    id: z.string().max(64).regex(/^(?:[a-f\d]{24}|#FF-\d{6,})$/i),
  })
  .strict();

export const fulfilmentTransitionSchema = z
  .object({
    status: z.enum(["processing", "out_for_delivery", "delivered"]),
  })
  .strict();

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year!, month! - 1, day!));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
  });

function dayNumber(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return Math.floor(Date.UTC(year!, month! - 1, day!) / 86_400_000);
}

export const storeReportQuerySchema = z
  .object({ from: dateOnly, to: dateOnly })
  .strict()
  .refine((value) => value.from <= value.to, {
    message: "from must be on or before to",
    path: ["from"],
  })
  .refine((value) => dayNumber(value.to) - dayNumber(value.from) < 366, {
    message: "Report range cannot exceed 366 calendar days",
    path: ["to"],
  });

export const storeTransactionsQuerySchema = z
  .object({
    from: dateOnly,
    to: dateOnly,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((value) => value.from <= value.to, {
    message: "from must be on or before to",
    path: ["from"],
  })
  .refine((value) => dayNumber(value.to) - dayNumber(value.from) < 366, {
    message: "Report range cannot exceed 366 calendar days",
    path: ["to"],
  });

export type StoreOrderListQuery = z.infer<typeof storeOrderListQuerySchema>;
export type StoreReportQuery = z.infer<typeof storeReportQuerySchema>;
export type StoreTransactionsQuery = z.infer<typeof storeTransactionsQuerySchema>;
