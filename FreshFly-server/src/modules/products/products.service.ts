import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";
import { productSlugBase, uniqueSlug } from "../../common/slug.js";
import { escapeRegExp } from "../../common/model-registry.js";
import { getCategoryModel } from "../categories/categories.model.js";
import { getStoreModel } from "../stores/stores.model.js";
import {
  availableQty,
  discountRatio,
  getProductModel,
  type ProductImageAsset,
  type ProductLean,
  type ProductStatus,
} from "./products.model.js";
import type { BulkUpdateInput, CreateProductInput, ShopQuery, UpdateProductInput } from "./products.validator.js";

export const CURRENCY = "BDT";

export interface ProductDto {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  unit: string;
  description: string;
  images: string[];
  imageAsset?: ProductImageAsset;
  pricePoisha: number;
  compareAtPoisha: number | null;
  currency: typeof CURRENCY;
  categoryId: string;
  storeId: string;
  storeName?: string;
  storeSlug?: string;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  inStock: boolean;
  status: ProductStatus;
  ratingAvg: number;
  reviewCount: number;
  badges: string[];
  nutrition?: Record<string, string | number>;
  createdAt: Date;
  updatedAt: Date;
}

export function toProductDto(doc: ProductLean, store?: { name: string; slug: string } | null): ProductDto {
  const available = availableQty(doc);
  return {
    id: String(doc._id),
    slug: doc.slug,
    sku: doc.sku ?? null,
    name: doc.name,
    unit: doc.unit,
    description: doc.description ?? "",
    images: doc.images ?? [],
    ...(doc.imageAsset ? { imageAsset: doc.imageAsset } : {}),
    pricePoisha: doc.pricePoisha,
    compareAtPoisha: doc.compareAtPoisha ?? null,
    currency: CURRENCY,
    categoryId: String(doc.categoryId),
    storeId: String(doc.storeId),
    ...(store ? { storeName: store.name, storeSlug: store.slug } : {}),
    stockQty: doc.stockQty,
    reservedQty: doc.reservedQty,
    availableQty: available,
    inStock: doc.status === "active" && available > 0,
    status: doc.status,
    ratingAvg: doc.ratingAvg ?? 0,
    reviewCount: doc.reviewCount ?? 0,
    badges: doc.badges ?? [],
    ...(doc.nutrition ? { nutrition: doc.nutrition as Record<string, string | number> } : {}),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

const SORTS: Record<string, Record<string, 1 | -1>> = {
  recommended: { ratingAvg: -1, reviewCount: -1, createdAt: -1 },
  "price-asc": { pricePoisha: 1, createdAt: -1 },
  "price-desc": { pricePoisha: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  // `discount` is applied post-query (ratio sort) below.
  discount: { pricePoisha: 1 },
};

/** Parse the `stores` CSV filter into slugs/ObjectIds (max 20, blanks dropped). */
export function parseStoreFilter(csv?: string): string[] {
  if (!csv) return [];
  return csv.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
}

export async function resolveCategoryFilter(category?: string): Promise<string | null> {
  if (!category) return null;
  const Category = await getCategoryModel();
  if (Types.ObjectId.isValid(category) && /^[a-f\d]{24}$/i.test(category)) return category;
  const doc = await Category.findOne({ slug: category }).select("_id").lean();
  return doc ? String(doc._id) : "__no_such_category__";
}

async function suspendedOrMissingStoreIds(): Promise<string[]> {
  const Store = await getStoreModel();
  const stores = await Store.find({ status: { $ne: "suspended" } }).select("_id").lean();
  return stores.map((s) => String(s._id));
}

/**
 * Public shop query. Only `active` products from non-suspended stores are
 * visible. `discount` sort ranks by (compareAt-price)/compareAt — computed
 * over the filtered set before pagination so ordering is contract-stable.
 */
export async function listPublicProducts(query: ShopQuery) {
  const Product = await getProductModel();
  const filter: Record<string, unknown> = { status: "active" };
  const visibleStoreIds = await suspendedOrMissingStoreIds();
  filter.storeId = { $in: visibleStoreIds };

  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ name: rx }, { description: rx }];
  }
  const categoryId = await resolveCategoryFilter(query.category);
  if (categoryId) filter.categoryId = categoryId;
  if (query.min !== undefined) filter.pricePoisha = { ...(filter.pricePoisha as object | undefined), $gte: query.min };
  if (query.max !== undefined) filter.pricePoisha = { ...(filter.pricePoisha as object | undefined), $lte: query.max };
  if (query.sale) filter.compareAtPoisha = { $gt: 0 }; // refined below by JS-side sale check on price

  const storeFilterIds = parseStoreFilter(query.stores);
  if (storeFilterIds.length > 0) {
    const Store = await getStoreModel();
    const matched = await Store.find({
      $or: [{ slug: { $in: storeFilterIds } }, { _id: { $in: storeFilterIds.filter((s) => Types.ObjectId.isValid(s)) } }],
    })
      .select("_id")
      .lean();
    const matchedIds = matched.map((s) => String(s._id)).filter((id) => visibleStoreIds.includes(id));
    filter.storeId = { $in: matchedIds };
  }

  const sort = SORTS[query.sort] ?? SORTS.recommended!;
  let docs = (await Product.find(filter).sort(sort).lean()) as unknown as ProductLean[];
  if (query.sale) {
    docs = docs.filter((d) => (d.compareAtPoisha ?? 0) > d.pricePoisha);
  }
  if (query.sort === "discount") {
    docs.sort((a, b) => discountRatio(b) - discountRatio(a) || b.createdAt.getTime() - a.createdAt.getTime());
  }

  const total = docs.length;
  const skip = (query.page - 1) * query.limit;
  const pageDocs = docs.slice(skip, skip + query.limit);
  const items = await withStoreSummaries(pageDocs);
  return { items, total };
}

async function withStoreSummaries(docs: ProductLean[]): Promise<ProductDto[]> {
  if (docs.length === 0) return [];
  const Store = await getStoreModel();
  const ids = [...new Set(docs.map((d) => String(d.storeId)))];
  const stores = await Store.find({ _id: { $in: ids } }).select("name slug").lean();
  const byId = new Map(stores.map((s) => [String(s._id), { name: s.name, slug: s.slug }]));
  return docs.map((d) => toProductDto(d, byId.get(String(d.storeId)) ?? null));
}

export async function getPublicProduct(idOrSlug: string) {
  const Product = await getProductModel();
  let doc: ProductLean | null = null;
  if (Types.ObjectId.isValid(idOrSlug) && /^[a-f\d]{24}$/i.test(idOrSlug)) {
    doc = (await Product.findById(idOrSlug).lean()) as ProductLean | null;
  }
  if (!doc) doc = (await Product.findOne({ slug: idOrSlug }).lean()) as ProductLean | null;
  if (!doc || doc.status !== "active") throw ApiError.notFound("Product not found");

  const Store = await getStoreModel();
  const store = await Store.findById(doc.storeId).select("name slug status").lean();
  if (!store || store.status === "suspended") throw ApiError.notFound("Product not found");

  const related = (await Product.find({
    status: "active",
    categoryId: doc.categoryId,
    _id: { $ne: doc._id },
  })
    .sort({ ratingAvg: -1, reviewCount: -1 })
    .limit(4)
    .select("_id")
    .lean()) as Array<{ _id: unknown }>;

  const dto = toProductDto(doc, { name: store.name, slug: store.slug });
  return { ...dto, relatedIds: related.map((r) => String(r._id)) };
}

// --- Manager-scoped operations (storeId always from the session record) ---

function requireAssignedStore(storeId: string | null): string {
  if (!storeId) throw ApiError.forbidden("No store assigned to this manager");
  return storeId;
}

export async function listManagerProducts(
  storeId: string | null,
  query: { q?: string; category?: string; status?: ProductStatus; page: number; limit: number },
) {
  const scoped = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const filter: Record<string, unknown> = { storeId: scoped };
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ name: rx }, { description: rx }, { sku: rx }];
  }
  const categoryId = await resolveCategoryFilter(query.category);
  if (categoryId) filter.categoryId = categoryId;
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(query.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { items: (docs as unknown as ProductLean[]).map((d) => toProductDto(d)), total };
}

async function assertCategoryExists(categoryId: string): Promise<void> {
  const Category = await getCategoryModel();
  const exists = await Category.exists({ _id: categoryId });
  if (!exists) throw ApiError.validation("categoryId does not refer to an existing category");
}

export async function createManagerProduct(
  storeId: string | null,
  createdBy: string,
  input: CreateProductInput,
): Promise<ProductDto> {
  const scoped = requireAssignedStore(storeId);
  await assertCategoryExists(input.categoryId);
  const Product = await getProductModel();
  const Store = await getStoreModel();
  const store = await Store.findById(scoped).select("slug").lean();
  if (!store) throw ApiError.notFound("Assigned store not found");
  const slug = await uniqueSlug(productSlugBase(store.slug, input.name), async (s) =>
    Boolean(await Product.exists({ slug: s })),
  );
  let doc;
  try {
    doc = await Product.create({
      name: input.name,
      slug,
      unit: input.unit,
      description: input.description ?? "",
      images: input.images ?? [],
      pricePoisha: input.pricePoisha,
      compareAtPoisha: input.compareAtPoisha ?? null,
      categoryId: input.categoryId,
      storeId: scoped,
      stockQty: input.stockQty ?? 0,
      reservedQty: 0,
      status: input.status ?? "draft",
      sku: input.sku ?? null,
      badges: input.badges ?? [],
      nutrition: input.nutrition,
      createdBy,
    });
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      throw ApiError.conflict("Product slug or SKU already exists");
    }
    throw err;
  }
  return toProductDto(doc.toObject() as ProductLean);
}

/**
 * Load a product for manager mutation. Another store's product is 404
 * (existence-hiding, consistent across manager product routes).
 */
async function loadOwnProduct(storeId: string | null, id: string): Promise<ProductLean> {
  const scoped = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const doc = (await Product.findOne({ _id: id, storeId: scoped }).lean()) as ProductLean | null;
  if (!doc) throw ApiError.notFound("Product not found");
  return doc;
}

/** Upload pipeline entry points reuse the same store-scoped product service. */
export function loadManagerProductForImageUpload(storeId: string | null, id: string): Promise<ProductLean> {
  return loadOwnProduct(storeId, id);
}

export async function persistManagerProductImage(
  existing: ProductLean,
  images: string[],
  imageAsset: ProductImageAsset,
): Promise<ProductLean | null> {
  const Product = await getProductModel();
  const doc = await Product.findOneAndUpdate(
    { _id: existing._id, storeId: existing.storeId, updatedAt: existing.updatedAt },
    { $set: { images, imageAsset } },
    { new: true, runValidators: true },
  ).lean();
  return doc as unknown as ProductLean | null;
}

export async function updateManagerProduct(
  storeId: string | null,
  id: string,
  input: UpdateProductInput,
): Promise<ProductDto> {
  const existing = await loadOwnProduct(storeId, id);
  if (input.categoryId) await assertCategoryExists(input.categoryId);
  const compareAt = input.compareAtPoisha !== undefined ? input.compareAtPoisha : existing.compareAtPoisha;
  const price = input.pricePoisha ?? existing.pricePoisha;
  if (compareAt != null && compareAt < price) {
    throw ApiError.validation("compareAtPoisha must be >= pricePoisha");
  }
  const Product = await getProductModel();
  let doc;
  try {
    const update =
      input.images !== undefined &&
      existing.imageAsset != null &&
      input.images[0] !== existing.imageAsset.url
        ? { $set: input, $unset: { imageAsset: 1 } }
        : { $set: input };
    doc = await Product.findOneAndUpdate(
      { _id: existing._id, storeId: existing.storeId },
      update,
      { new: true, runValidators: true },
    ).lean();
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      throw ApiError.conflict("Product SKU already exists in this store");
    }
    throw err;
  }
  if (!doc) throw ApiError.notFound("Product not found");
  return toProductDto(doc as unknown as ProductLean);
}

/** Manager detail lookup; a foreign-store id is indistinguishable from missing. */
export async function getManagerProduct(storeId: string | null, id: string): Promise<ProductDto> {
  const doc = await loadOwnProduct(storeId, id);
  return toProductDto(doc);
}

/** Manager delete = deactivate (archive): records may be referenced by later orders. */
export async function archiveManagerProduct(storeId: string | null, id: string): Promise<ProductDto> {
  const existing = await loadOwnProduct(storeId, id);
  const Product = await getProductModel();
  const doc = await Product.findOneAndUpdate(
    { _id: id, storeId: existing.storeId },
    { $set: { status: "archived" } },
    { new: true },
  ).lean();
  return toProductDto(doc as unknown as ProductLean);
}

/**
 * Bulk update: every item is existence/ownership- and value-checked FIRST;
 * if anything fails, nothing is written (all-or-nothing at the API level).
 */
export async function bulkUpdateManagerProducts(
  storeId: string | null,
  input: BulkUpdateInput,
): Promise<ProductDto[]> {
  const scoped = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  let result: ProductDto[] | null = null;
  try {
    await session.withTransaction(async () => {
      const docs: ProductLean[] = [];
      for (const item of input.items) {
        const doc = (await Product.findOne({ _id: item.id, storeId: scoped })
          .session(session)
          .lean()) as ProductLean | null;
        if (!doc) {
          throw ApiError.forbidden(
            "Bulk update rejected: an item does not belong to your store; nothing was changed",
          );
        }
        if (
          item.pricePoisha !== undefined &&
          doc.compareAtPoisha != null &&
          doc.compareAtPoisha < item.pricePoisha
        ) {
          throw ApiError.validation(
            "Bulk update rejected: pricePoisha above compareAtPoisha; nothing was changed",
          );
        }
        docs.push(doc);
      }

      const updated: ProductDto[] = [];
      for (const [i, item] of input.items.entries()) {
        const { id, ...fields } = item;
        const doc = docs[i]!;
        const docUpdated = await Product.findOneAndUpdate(
          { _id: id, storeId: scoped, updatedAt: doc.updatedAt },
          { $set: { ...fields } },
          { new: true, runValidators: true, session },
        ).lean();
        if (!docUpdated) throw ApiError.conflict("Bulk update lost a concurrent product change; please retry");
        updated.push(toProductDto(docUpdated as unknown as ProductLean));
      }
      result = updated;
    });
    if (!result) throw ApiError.internal("Bulk update did not complete");
    return result;
  } catch (err) {
    const error = err as { code?: number; errorLabels?: string[] };
    if (error?.code === 112 || error?.code === 251 || error?.errorLabels?.includes("TransientTransactionError")) {
      throw ApiError.conflict("Bulk update encountered a concurrent change; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

// --- Admin moderation ---

export async function listAdminProducts(
  query: { status?: ProductStatus; storeId?: string; page: number; limit: number },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Product = await getProductModel();
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.storeId) filter.storeId = query.storeId;
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { items: await withStoreSummaries(docs as unknown as ProductLean[]), total };
}

export async function adminUpdateProduct(id: string, status: ProductStatus, actorId: string): Promise<ProductDto> {
  await assertAdminActor(actorId);
  if (!/^[a-f\d]{24}$/i.test(id)) throw ApiError.validation("Invalid product id");
  const Product = await getProductModel();
  const session = await (await connectMongoose()).startSession();
  try {
    let result: ProductDto | null = null;
    await session.withTransaction(async () => {
      const existing = await Product.findById(id).select("status").session(session).lean();
      if (!existing) throw ApiError.notFound("Product not found");
      if (existing.status === status) {
        const same = await Product.findById(id).session(session).lean();
        if (!same) throw ApiError.notFound("Product not found");
        result = toProductDto(same as unknown as ProductLean);
        return;
      }
      const doc = await Product.findOneAndUpdate(
        { _id: id, status: existing.status },
        { $set: { status } },
        { new: true, runValidators: true, session },
      ).lean();
      if (!doc) throw ApiError.conflict("Product changed concurrently; please retry");
      const dto = toProductDto(doc as unknown as ProductLean);
      await recordAdminAction(
        actorId,
        {
          action: "product.moderated",
          targetType: "product",
          targetId: dto.id,
          details: { statusFrom: existing.status, statusTo: status },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Product moderation did not complete");
    return result;
  } finally {
    await session.endSession();
  }
}
