import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";
import { getProductModel } from "../products/products.model.js";
import { getReviewModel, type ReviewDoc } from "./reviews.model.js";

export interface ReviewDto {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function toDto(doc: ReviewDoc & { _id: unknown }): ReviewDto {
  return {
    id: String(doc._id),
    productId: String(doc.productId),
    userId: String(doc.userId),
    rating: doc.rating,
    comment: doc.comment ?? "",
    verifiedPurchase: doc.verifiedPurchase,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function loadActiveProduct(productIdOrSlug: string) {
  const Product = await getProductModel();
  let doc = null;
  if (Types.ObjectId.isValid(productIdOrSlug) && /^[a-f\d]{24}$/i.test(productIdOrSlug)) {
    doc = await Product.findOne({ _id: productIdOrSlug, isTestData: { $ne: true } }).lean();
  }
  if (!doc) doc = await Product.findOne({ slug: productIdOrSlug, isTestData: { $ne: true } }).lean();
  if (!doc || doc.status !== "active") throw ApiError.notFound("Product not found");
  return doc;
}

export interface ReviewAggregates {
  ratingAvg: number;
  reviewCount: number;
}

export async function listReviews(
  productIdOrSlug: string,
  page: number,
  limit: number,
): Promise<{ items: ReviewDto[]; total: number; aggregates: ReviewAggregates }> {
  const product = await loadActiveProduct(productIdOrSlug);
  const Review = await getReviewModel();
  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Review.find({ productId: product._id, isTestData: { $ne: true } }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Review.countDocuments({ productId: product._id, isTestData: { $ne: true } }),
  ]);
  return {
    items: docs.map((d) => toDto(d as never)),
    total,
    aggregates: { ratingAvg: product.ratingAvg ?? 0, reviewCount: product.reviewCount ?? 0 },
  };
}

/**
 * Create the caller's review: customer-only (route gate), one per
 * user+product (unique index → 409). `verifiedPurchase` stays false until
 * the orders module (Phase 4) can prove a delivered purchase — it is never
 * taken from the client. Product aggregates are updated in the same call.
 */
export async function createReview(
  productIdOrSlug: string,
  userId: string,
  input: { rating: number; comment?: string },
): Promise<ReviewDto> {
  const product = await loadActiveProduct(productIdOrSlug);
  const Review = await getReviewModel();
  const Product = await getProductModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReviewDto | null = null;
    await session.withTransaction(async () => {
      const existing = await Review.exists({ userId, productId: product._id }).session(session);
      if (existing) throw ApiError.conflict("You have already reviewed this product");
      const [created] = await Review.create(
        [
          {
            productId: product._id,
            userId,
            rating: input.rating,
            comment: input.comment ?? "",
            verifiedPurchase: false,
          },
        ],
        { session },
      );
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: product._id, status: "active" },
        { $inc: { ratingSum: input.rating, reviewCount: 1 } },
        { new: true, session },
      );
      if (!created || !updatedProduct) throw ApiError.notFound("Product not found");
      await Product.updateOne(
        { _id: product._id },
        { $set: { ratingAvg: updatedProduct.ratingSum / updatedProduct.reviewCount } },
        { session },
      );
      result = toDto(created.toObject() as never);
    });
    if (!result) throw ApiError.internal("Review creation did not complete");
    return result;
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      throw ApiError.conflict("You have already reviewed this product");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function listAdminReviews(
  query: {
    productId?: string;
    userId?: string;
    minRating?: number;
    maxRating?: number;
    page: number;
    limit: number;
  },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Review = await getReviewModel();
  const filter: Record<string, unknown> = { isTestData: { $ne: true } };
  if (query.productId) filter.productId = query.productId;
  if (query.userId) filter.userId = query.userId;
  if (query.minRating !== undefined || query.maxRating !== undefined) {
    filter.rating = {
      ...(query.minRating !== undefined ? { $gte: query.minRating } : {}),
      ...(query.maxRating !== undefined ? { $lte: query.maxRating } : {}),
    };
  }
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Review.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => toDto(doc as never)), total };
}

/** Delete a moderated review and recompute its parent rating atomically. */
export async function adminDeleteReview(reviewId: string, actorId: string): Promise<void> {
  await assertAdminActor(actorId);
  if (!/^[a-f\d]{24}$/i.test(reviewId)) throw ApiError.validation("Invalid review id");
  const Review = await getReviewModel();
  const Product = await getProductModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    await session.withTransaction(async () => {
      const review = await Review.findOne({ _id: reviewId, isTestData: { $ne: true } }).session(session).lean();
      if (!review) throw ApiError.notFound("Review not found");
      const deleted = await Review.deleteOne({ _id: review._id, isTestData: { $ne: true } }, { session });
      if (deleted.deletedCount !== 1) throw ApiError.conflict("Review changed concurrently");

      const [rating] = await Review.aggregate([
        { $match: { productId: review.productId, isTestData: { $ne: true } } },
        { $group: { _id: null, ratingSum: { $sum: "$rating" }, reviewCount: { $sum: 1 } } },
      ]).session(session);
      const ratingSum = rating?.ratingSum ?? 0;
      const reviewCount = rating?.reviewCount ?? 0;
      await Product.updateOne(
        { _id: review.productId },
        { $set: { ratingSum, reviewCount, ratingAvg: reviewCount > 0 ? ratingSum / reviewCount : 0 } },
        { session },
      );
      await recordAdminAction(
        actorId,
        {
          action: "review.deleted",
          targetType: "review",
          targetId: reviewId,
          details: { productId: String(review.productId), rating: review.rating },
        },
        session,
      );
    });
  } finally {
    await session.endSession();
  }
}
