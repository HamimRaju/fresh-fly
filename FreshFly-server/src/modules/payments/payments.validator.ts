import { z } from "zod";

/** Payment initiation: order only — amount/method/tran come from the server order. */
export const initiatePaymentSchema = z
  .object({
    orderId: z.string().trim().min(1).max(64),
  })
  .strict();

/**
 * Gateway form payloads (return + IPN) carry many provider fields — accept
 * and pass through unknown keys; values are coerced to strings by the parser.
 * This schema only guarantees a flat string map; all semantics are verified
 * in the payments service (signature + validation API + ledger binding).
 */
export const gatewayPayloadSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
