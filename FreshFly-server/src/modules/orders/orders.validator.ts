import { z } from "zod";
import { addressSchema } from "../../common/address-schema.js";
import { DELIVERY_METHODS, ORDER_STATUSES, PAYMENT_METHODS } from "./state-machine.js";

export { addressSchema, bdPhone } from "../../common/address-schema.js";

/**
 * Checkout accepts EITHER a saved address (`addressId`, owner-checked inside the
 * placement transaction) OR an inline address. Either way the address is
 * snapshotted onto the order. Strict: client prices/totals/status are rejected.
 */
export const checkoutSchema = z
  .object({
    address: addressSchema.optional(),
    addressId: z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid addressId").optional(),
    deliveryMethod: z.enum(DELIVERY_METHODS).default("standard"),
    paymentMethod: z.enum(PAYMENT_METHODS),
    couponCode: z.string().trim().min(1).max(40).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
    demoItems: z.array(
      z.object({
        productId: z.string().trim().min(1).max(120),
        quantity: z.number().int().min(1).max(99),
      }).strict(),
    ).max(50).optional(),
  })
  .strict()
  .refine((v) => Boolean(v.address) !== Boolean(v.addressId), {
    message: "Provide exactly one of address or addressId",
    path: ["addressId"],
  });

export const orderListQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
