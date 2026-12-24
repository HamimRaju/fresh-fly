import { ApiError } from "../../common/api-error.js";
import { slugify, uniqueSlug } from "../../common/slug.js";
import { parsePagination } from "../../common/pagination.js";
import { connectMongoose } from "../../config/db.js";
import { getCategoryModel, type CategoryDoc } from "./categories.model.js";
import { getProductModel } from "../products/products.model.js";
import type { CreateCategoryInput, UpdateCategoryInput } from "./categories.validator.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toCategoryDto(doc: CategoryDoc & { _id: unknown }): CategoryDto {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    image: doc.image ?? null,
    sortOrder: doc.sortOrder,
    isActive: doc.isActive,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Public list: active categories only, sorted for shop pills. */
export async function listPublicCategories() {
  const Category = await getCategoryModel();
  const docs = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  return docs.map((d) => toCategoryDto(d as never));
}

export async function listAdminCategories(query: unknown, actorId: string) {
  await assertAdminActor(actorId);
  const Category = await getCategoryModel();
  const { page, limit, skip } = parsePagination(query);
  const docs = await Category.find({})
    .sort({ sortOrder: 1, name: 1 })
    .skip(skip)
    .limit(limit)
    .lean();
  const total = await Category.countDocuments({});
  return { items: docs.map((d) => toCategoryDto(d as never)), page, limit, total };
}

export async function createCategory(input: CreateCategoryInput, actorId: string): Promise<CategoryDto> {
  await assertAdminActor(actorId);
  const Category = await getCategoryModel();
  const session = await (await connectMongoose()).startSession();
  try {
    let result: CategoryDto | null = null;
    await session.withTransaction(async () => {
      const slug = await uniqueSlug(slugify(input.name), async (s) =>
        Boolean(await Category.exists({ slug: s }).session(session)),
      );
      const [doc] = await Category.create(
        [
          {
            name: input.name,
            slug,
            image: input.image ?? null,
            sortOrder: input.sortOrder ?? 0,
            isActive: input.isActive ?? true,
          },
        ],
        { session },
      );
      if (!doc) throw ApiError.internal("Category creation did not complete");
      const dto = toCategoryDto(doc.toObject() as never);
      await recordAdminAction(
        actorId,
        {
          action: "category.created",
          targetType: "category",
          targetId: dto.id,
          details: { isActive: dto.isActive, sortOrder: dto.sortOrder },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Category creation did not complete");
    return result;
  } finally {
    await session.endSession();
  }
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorId: string,
): Promise<CategoryDto> {
  await assertAdminActor(actorId);
  const Category = await getCategoryModel();
  const session = await (await connectMongoose()).startSession();
  try {
    let result: CategoryDto | null = null;
    await session.withTransaction(async () => {
      const doc = await Category.findByIdAndUpdate(
        id,
        { $set: input },
        { new: true, runValidators: true, session },
      );
      if (!doc) throw ApiError.notFound("Category not found");
      const dto = toCategoryDto(doc.toObject() as never);
      await recordAdminAction(
        actorId,
        {
          action: "category.updated",
          targetType: "category",
          targetId: dto.id,
          details: {
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
            ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Category update did not complete");
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Delete refuses while products reference the category (409) so catalogue
 * rows are never orphaned; deactivate (isActive=false) instead.
 */
export async function deleteCategory(id: string, actorId: string): Promise<void> {
  await assertAdminActor(actorId);
  const Category = await getCategoryModel();
  const Product = await getProductModel();
  const session = await (await connectMongoose()).startSession();
  try {
    await session.withTransaction(async () => {
      const inUse = await Product.exists({ categoryId: id }).session(session);
      if (inUse) {
        throw ApiError.conflict("Category has products; deactivate it instead of deleting");
      }
      const deleted = await Category.findByIdAndDelete(id, { session });
      if (!deleted) throw ApiError.notFound("Category not found");
      await recordAdminAction(
        actorId,
        {
          action: "category.deleted",
          targetType: "category",
          targetId: id,
        },
        session,
      );
    });
  } finally {
    await session.endSession();
  }
}
