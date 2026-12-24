import { z } from "zod";

/** BD mobile: 01XXXXXXXXX or +8801XXXXXXXXX. Shared by profile, address book and checkout. */
export const bdPhone = z
  .string()
  .trim()
  .regex(/^(\+880|0)1[3-9]\d{8}$/, "Invalid Bangladeshi phone number");

/** Delivery/contact address fields (also snapshotted onto orders at placement). */
export const addressFieldsShape = {
  name: z.string().trim().min(1).max(100),
  phone: bdPhone,
  street: z.string().trim().min(1).max(200),
  apartment: z.string().trim().max(100).optional(),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
};

/** Strict inline address: unknown keys (ids, owner, defaults, totals) are rejected. */
export const addressSchema = z.object(addressFieldsShape).strict();

export type AddressInput = z.infer<typeof addressSchema>;
