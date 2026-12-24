import { z } from "zod";

const urlOrNull = z.string().trim().max(2048).url().nullable();

export const storeAddressSchema = z
  .object({
    street: z.string().trim().max(200).optional(),
    area: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(20).optional(),
  })
  .strict();

const geoSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .strict();

/** Fields a store manager may edit on their own store (never status/managerId/slug). */
export const updateOwnStoreSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(2000).optional(),
    logo: urlOrNull.optional(),
    cover: urlOrNull.optional(),
    address: storeAddressSchema.optional(),
    hours: z.string().trim().max(200).optional(),
    isOpen: z.boolean().optional(),
    geo: geoSchema.nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

/** Admin creates a store (starts `pending`; manager assignment is a separate PATCH). */
export const createStoreSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(2000).optional(),
    logo: urlOrNull.optional(),
    cover: urlOrNull.optional(),
    address: storeAddressSchema.optional(),
    hours: z.string().trim().max(200).optional(),
    isOpen: z.boolean().optional(),
    geo: geoSchema.nullable().optional(),
  })
  .strict();

/** Admin moderation: status transitions and/or manager assignment. */
export const adminUpdateStoreSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(2000).optional(),
    logo: urlOrNull.optional(),
    cover: urlOrNull.optional(),
    address: storeAddressSchema.optional(),
    hours: z.string().trim().max(200).optional(),
    isOpen: z.boolean().optional(),
    geo: geoSchema.nullable().optional(),
    status: z.enum(["pending", "verified", "rejected", "suspended"]).optional(),
    managerId: z.string().trim().regex(/^[a-f\d]{24}$/i).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field is required",
  });

export const publicStoreQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  area: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminStoreQuerySchema = z.object({
  status: z.enum(["pending", "verified", "rejected", "suspended"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type UpdateOwnStoreInput = z.infer<typeof updateOwnStoreSchema>;
export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type AdminUpdateStoreInput = z.infer<typeof adminUpdateStoreSchema>;
