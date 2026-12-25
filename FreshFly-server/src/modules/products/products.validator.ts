import { z } from "zod";

const imageUrl = z
  .string()
  .trim()
  .max(2048)
  // Keep the established absolute-URL contract and additionally allow only
  // catalogue-owned root-relative paths for the new local dummy-image mapping.
  .refine(
    (value) =>
      z.string().url().safeParse(value).success ||
      /^\/images\/products\/(?:[a-z0-9-]+\/)+[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp)$/i.test(value),
    "Image references must be an absolute URL or an approved /images/products/ path.",
  );
const nutritionSchema = z.record(z.string().max(50), z.union([z.number(), z.string().max(100)]));

/**
 * Manager create. `storeId` is NEVER accepted (strict): the server scopes
 * every write to the manager's assigned store from the session record.
 * Prices are integer poisha.
 */
export const createProductSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    sku: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/).transform((v) => v.toUpperCase()).optional(),
    unit: z.string().trim().min(1).max(50),
    description: z.string().trim().max(5000).optional(),
    images: z.array(imageUrl).max(8).optional(),
    pricePoisha: z.number().int().min(1).max(100_000_000),
    compareAtPoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    categoryId: z.string().regex(/^[a-f\d]{24}$/i),
    stockQty: z.number().int().min(0).max(1_000_000).optional(),
    status: z.enum(["active", "draft", "archived"]).optional(),
    badges: z.array(z.string().trim().min(1).max(30)).max(5).optional(),
    nutrition: nutritionSchema.optional(),
  })
  .strict()
  .refine((v) => v.compareAtPoisha == null || v.compareAtPoisha >= v.pricePoisha, {
    message: "compareAtPoisha must be >= pricePoisha",
  });

/** Manager update (own store only, enforced in service). Partial. */
export const updateProductSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    sku: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/).transform((v) => v.toUpperCase()).nullable().optional(),
    unit: z.string().trim().min(1).max(50).optional(),
    description: z.string().trim().max(5000).optional(),
    images: z.array(imageUrl).max(8).optional(),
    pricePoisha: z.number().int().min(1).max(100_000_000).optional(),
    compareAtPoisha: z.number().int().min(0).max(100_000_000).nullable().optional(),
    categoryId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    status: z.enum(["active", "draft", "archived"]).optional(),
    badges: z.array(z.string().trim().min(1).max(30)).max(5).optional(),
    nutrition: nutritionSchema.nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" })
  .refine(
    (v) =>
      v.pricePoisha === undefined ||
      v.compareAtPoisha === undefined ||
      v.compareAtPoisha === null ||
      v.compareAtPoisha >= v.pricePoisha,
    { message: "compareAtPoisha must be >= pricePoisha" },
  );

/**
 * Bulk manager update: all-or-nothing. Every item is validated and
 * ownership-checked before any write is applied (see service).
 */
export const bulkUpdateProductsSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-f\d]{24}$/i),
            pricePoisha: z.number().int().min(1).max(100_000_000).optional(),
            status: z.enum(["active", "draft", "archived"]).optional(),
          })
          .strict()
          .refine((v) => v.pricePoisha !== undefined || v.status !== undefined, {
            message: "At least one updatable field is required",
          }),
      )
      .min(1)
      .max(100),
  })
  .strict();

/** Admin moderation: visibility/status only. */
export const adminUpdateProductSchema = z
  .object({
    status: z.enum(["active", "draft", "archived"]).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

/** Public shop query — parameters exactly as the shop URL (API spec §5). Money in poisha. */
export const shopQuerySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    category: z.string().trim().max(100).optional(),
    sort: z
      .enum(["recommended", "price-asc", "price-desc", "newest", "discount"])
      .default("recommended"),
    min: z.coerce.number().int().min(0).optional(),
    max: z.coerce.number().int().min(0).optional(),
    stores: z.string().trim().max(1000).optional(),
    sale: z.enum(["1", "true"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((v) => v.min === undefined || v.max === undefined || v.min <= v.max, {
    message: "min must be <= max",
  });

export const managerListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(100).optional(),
  status: z.enum(["active", "draft", "archived"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const adminListQuerySchema = z.object({
  status: z.enum(["active", "draft", "archived"]).optional(),
  storeId: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type BulkUpdateInput = z.infer<typeof bulkUpdateProductsSchema>;
export type ShopQuery = z.infer<typeof shopQuerySchema>;
