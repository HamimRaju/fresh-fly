import { z } from "zod";

/** Admin category create. Slug is server-generated from the name; a client-supplied slug is rejected (strict). */
export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    image: z.string().trim().max(2048).url().nullable().optional(),
    sortOrder: z.number().int().min(-10000).max(10000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

/** Admin category update. Slug is immutable (stable public URLs). */
export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    image: z.string().trim().max(2048).url().nullable().optional(),
    sortOrder: z.number().int().min(-10000).max(10000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
