import { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";
import { logger } from "../../utils/logger.js";
import { getCouponModel, getCouponRedemptionModel, type CouponDoc } from "./coupons.model.js";
import type { CreateCouponInput, UpdateCouponInput } from "./coupons.validator.js";

export interface CouponDto {
  id: string;
  code: string;
  type: "fixed" | "percent";
  valuePoisha: number | null;
  valuePercent: number | null;
  maxDiscountPoisha: number | null;
  minSubtotalPoisha: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  applicableProductIds: string[];
  applicableStoreIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export function toCouponDto(doc: CouponDoc & { _id: unknown }): CouponDto {
  return {
    id: String(doc._id),
    code: doc.code,
    type: doc.type,
    valuePoisha: doc.valuePoisha ?? null,
    valuePercent: doc.valuePercent ?? null,
    maxDiscountPoisha: doc.maxDiscountPoisha ?? null,
    minSubtotalPoisha: doc.minSubtotalPoisha ?? null,
    startsAt: doc.startsAt ?? null,
    endsAt: doc.endsAt ?? null,
    isActive: doc.isActive,
    usageLimit: doc.usageLimit ?? null,
    perUserLimit: doc.perUserLimit ?? null,
    usedCount: doc.usedCount ?? 0,
    applicableProductIds: (doc.applicableProductIds ?? []).map(String),
    applicableStoreIds: (doc.applicableStoreIds ?? []).map(String),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Pure discount computation — integer poisha only.
 * Percent: half-up rounding via integer arithmetic ((n·p + 50) / 100 floored).
 * Fixed: min(value, eligible). Cap applies last. Never exceeds eligible.
 */
export function computeDiscount(input: {
  type: "fixed" | "percent";
  valuePoisha: number | null;
  valuePercent: number | null;
  maxDiscountPoisha: number | null;
  eligibleSubtotalPoisha: number;
}): number {
  const eligible = Math.max(0, Math.floor(input.eligibleSubtotalPoisha));
  let discount = 0;
  if (input.type === "percent" && input.valuePercent != null) {
    discount = Math.floor((eligible * input.valuePercent + 50) / 100);
  } else if (input.type === "fixed" && input.valuePoisha != null) {
    discount = input.valuePoisha;
  }
  if (input.maxDiscountPoisha != null) discount = Math.min(discount, input.maxDiscountPoisha);
  return Math.min(Math.max(0, Math.floor(discount)), eligible);
}

export type CouponInvalidReason =
  | "not_found"
  | "inactive"
  | "not_started"
  | "expired"
  | "below_minimum"
  | "no_eligible_items"
  | "usage_limit_exceeded"
  | "per_user_limit_exceeded";

export interface CouponEvaluation {
  valid: boolean;
  reason?: CouponInvalidReason;
  discountPoisha: number;
}

/** Pure window/minimum/cap evaluation given already-loaded usage counts. */
export function evaluateCoupon(
  coupon: Pick<
    CouponDoc,
    | "isActive"
    | "startsAt"
    | "endsAt"
    | "minSubtotalPoisha"
    | "usageLimit"
    | "perUserLimit"
    | "type"
    | "valuePoisha"
    | "valuePercent"
    | "maxDiscountPoisha"
  >,
  input: { eligibleSubtotalPoisha: number; globalUsed: number; userUsed: number; now?: Date },
): CouponEvaluation {
  const now = input.now ?? new Date();
  if (!coupon.isActive) return { valid: false, reason: "inactive", discountPoisha: 0 };
  if (coupon.startsAt && now < coupon.startsAt) return { valid: false, reason: "not_started", discountPoisha: 0 };
  if (coupon.endsAt && now > coupon.endsAt) return { valid: false, reason: "expired", discountPoisha: 0 };
  const eligible = Math.max(0, Math.floor(input.eligibleSubtotalPoisha));
  if (eligible <= 0) return { valid: false, reason: "no_eligible_items", discountPoisha: 0 };
  if (coupon.minSubtotalPoisha != null && eligible < coupon.minSubtotalPoisha) {
    return { valid: false, reason: "below_minimum", discountPoisha: 0 };
  }
  if (coupon.usageLimit != null && input.globalUsed >= coupon.usageLimit) {
    return { valid: false, reason: "usage_limit_exceeded", discountPoisha: 0 };
  }
  if (coupon.perUserLimit != null && input.userUsed >= coupon.perUserLimit) {
    return { valid: false, reason: "per_user_limit_exceeded", discountPoisha: 0 };
  }
  return {
    valid: true,
    discountPoisha: computeDiscount({
      type: coupon.type,
      valuePoisha: coupon.valuePoisha ?? null,
      valuePercent: coupon.valuePercent ?? null,
      maxDiscountPoisha: coupon.maxDiscountPoisha ?? null,
      eligibleSubtotalPoisha: eligible,
    }),
  };
}

async function loadCouponByCode(code: string, session?: ClientSession) {
  const Coupon = await getCouponModel();
  const query = Coupon.findOne({ code: normalizeCode(code), isTestData: { $ne: true } });
  if (session) query.session(session);
  return query.lean();
}

async function usageCounts(couponId: Types.ObjectId, userId: string) {
  const Redemption = await getCouponRedemptionModel();
  const [globalUsed, userUsed] = await Promise.all([
    Redemption.countDocuments({ couponId, isTestData: { $ne: true } }),
    Redemption.countDocuments({ couponId, userId, isTestData: { $ne: true } }),
  ]);
  return { globalUsed, userUsed };
}

export interface CouponPreview {
  code: string;
  type: "fixed" | "percent";
  discountPoisha: number;
  eligibleSubtotalPoisha: number;
  valid: boolean;
  reason?: CouponInvalidReason;
}

/**
 * Preview validation for cart apply / `POST /coupons/validate`.
 * NEVER consumes a use — redemption happens only at order placement.
 */
export async function previewCoupon(
  code: string,
  userId: string,
  eligibleSubtotalPoisha: number,
): Promise<CouponPreview> {
  const coupon = await loadCouponByCode(code);
  if (!coupon) {
    return { code: normalizeCode(code), type: "fixed", discountPoisha: 0, eligibleSubtotalPoisha, valid: false, reason: "not_found" };
  }
  const counts = await usageCounts(coupon._id as Types.ObjectId, userId);
  const ev = evaluateCoupon(coupon, { eligibleSubtotalPoisha, ...counts });
  return {
    code: coupon.code,
    type: coupon.type,
    discountPoisha: ev.discountPoisha,
    eligibleSubtotalPoisha,
    valid: ev.valid,
    ...(ev.reason ? { reason: ev.reason } : {}),
  };
}

export async function getCouponByCode(code: string, session?: ClientSession) {
  return loadCouponByCode(code, session);
}

/**
 * Atomic redemption — the ONLY consumption path (called by order placement
 * in Phase 4; exercised directly by Phase 3 concurrency tests). Runs in a
 * MongoDB transaction: re-validates window/minimum/limits against counts
 * read inside the transaction, inserts the redemption, increments
 * `usedCount`. Any failure aborts with NO writes (rollback).
 */
export interface RedeemCouponInput {
  code: string;
  userId: string;
  orderId?: string | null;
  subtotalPoisha: number;
  eligibleSubtotalPoisha: number;
}

/**
 * Redemption core — runs inside the CALLER's transaction session (Phase 4
 * order placement calls this so order + stock + redemption commit together).
 * Re-validates window/minimum/limits against counts read in-session.
 */
export async function redeemCouponInSession(
  input: RedeemCouponInput,
  session: ClientSession,
): Promise<{ redemptionId: string; code: string; discountPoisha: number }> {
  const Coupon = await getCouponModel();
  const Redemption = await getCouponRedemptionModel();
  const coupon = await Coupon.findOne({ code: normalizeCode(input.code), isTestData: { $ne: true } }).session(session);
  if (!coupon) throw ApiError.notFound("Coupon not found");

  const [globalUsed, userUsed] = await Promise.all([
    Redemption.countDocuments({ couponId: coupon._id, isTestData: { $ne: true } }).session(session),
    Redemption.countDocuments({ couponId: coupon._id, userId: input.userId, isTestData: { $ne: true } }).session(session),
  ]);
  const ev = evaluateCoupon(coupon, {
    eligibleSubtotalPoisha: input.eligibleSubtotalPoisha,
    globalUsed,
    userUsed,
  });
  if (!ev.valid) {
    if (ev.reason === "usage_limit_exceeded" || ev.reason === "per_user_limit_exceeded") {
      throw ApiError.conflict("Coupon usage limit exceeded");
    }
    throw ApiError.validation(`Coupon is not valid: ${ev.reason}`);
  }

  const [created] = await Redemption.create(
    [
      {
        couponId: coupon._id,
        userId: input.userId,
        orderId: input.orderId ?? null,
        discountPoisha: ev.discountPoisha,
        subtotalPoisha: input.subtotalPoisha,
      },
    ],
    { session },
  );
  await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } }, { session });
  return {
    redemptionId: String(created!._id),
    code: coupon.code,
    discountPoisha: ev.discountPoisha,
  };
}

/**
 * Release a redemption inside the caller's transaction (order cancellation /
 * payment-expiry): deletes the ledger row and decrements `usedCount`.
 * Idempotent — no row (already released) is a no-op.
 */
export async function releaseCouponRedemptionInSession(
  orderId: string,
  session: ClientSession,
): Promise<boolean> {
  const Coupon = await getCouponModel();
  const Redemption = await getCouponRedemptionModel();
  const redemption = await Redemption.findOne({ orderId }).session(session).lean();
  if (!redemption) return false;
  await Redemption.deleteOne({ _id: redemption._id }, { session });
  await Coupon.updateOne(
    { _id: redemption.couponId, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } },
    { session },
  );
  return true;
}

export async function tryRedeemCoupon(input: {
  code: string;
  userId: string;
  orderId?: string | null;
  subtotalPoisha: number;
  eligibleSubtotalPoisha: number;
}): Promise<{ redemptionId: string; code: string; discountPoisha: number }> {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: { redemptionId: string; code: string; discountPoisha: number } | undefined;
    await session.withTransaction(async () => {
      result = await redeemCouponInSession(input, session);
    });
    return result!;
  } catch (err) {
    // Transaction write-conflict after retries → treat as limit contention.
    const name = err instanceof Error ? err.name : "";
    if (name === "MongoServerError" || name === "MongooseError") {
      logger.warn("coupon redemption aborted", { name });
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

// --- Admin management ---

export async function createCoupon(input: CreateCouponInput, actorId: string) {
  await assertAdminActor(actorId);
  const Coupon = await getCouponModel();
  const code = normalizeCode(input.code);
  const session = await (await connectMongoose()).startSession();
  try {
    let result: CouponDto | null = null;
    await session.withTransaction(async () => {
      if (await Coupon.exists({ code }).session(session)) throw ApiError.conflict("Coupon code already exists");
      const [doc] = await Coupon.create(
        [
          {
            code,
            type: input.type,
            valuePoisha: input.type === "fixed" ? input.valuePoisha : null,
            valuePercent: input.type === "percent" ? input.valuePercent : null,
            maxDiscountPoisha: input.maxDiscountPoisha ?? null,
            minSubtotalPoisha: input.minSubtotalPoisha ?? null,
            startsAt: input.startsAt ? new Date(input.startsAt) : null,
            endsAt: input.endsAt ? new Date(input.endsAt) : null,
            isActive: input.isActive ?? true,
            usageLimit: input.usageLimit ?? null,
            perUserLimit: input.perUserLimit ?? null,
            applicableProductIds: input.applicableProductIds ?? [],
            applicableStoreIds: input.applicableStoreIds ?? [],
          },
        ],
        { session },
      );
      if (!doc) throw ApiError.internal("Coupon creation did not complete");
      const dto = toCouponDto(doc.toObject() as never);
      await recordAdminAction(
        actorId,
        {
          action: "coupon.created",
          targetType: "coupon",
          targetId: dto.id,
          details: { type: dto.type, isActive: dto.isActive },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Coupon creation did not complete");
    return result;
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) throw ApiError.conflict("Coupon code already exists");
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function listCoupons(page: number, limit: number, actorId: string) {
  await assertAdminActor(actorId);
  const Coupon = await getCouponModel();
  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Coupon.find({ isTestData: { $ne: true } }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Coupon.countDocuments({ isTestData: { $ne: true } }),
  ]);
  return { items: docs.map((d) => toCouponDto(d as never)), total };
}

export async function updateCoupon(id: string, input: UpdateCouponInput, actorId: string) {
  await assertAdminActor(actorId);
  if (!Types.ObjectId.isValid(id)) throw ApiError.validation("Invalid coupon id");
  const Coupon = await getCouponModel();
  const session = await (await connectMongoose()).startSession();
  try {
    let result: CouponDto | null = null;
    await session.withTransaction(async () => {
      const $set: Record<string, unknown> = { ...input };
      if (input.startsAt !== undefined) $set.startsAt = input.startsAt ? new Date(input.startsAt) : null;
      if (input.endsAt !== undefined) $set.endsAt = input.endsAt ? new Date(input.endsAt) : null;
      const doc = await Coupon.findOneAndUpdate(
        { _id: id, isTestData: { $ne: true } },
        { $set },
        { new: true, runValidators: true, session },
      ).lean();
      if (!doc) throw ApiError.notFound("Coupon not found");
      const dto = toCouponDto(doc as never);
      await recordAdminAction(
        actorId,
        {
          action: "coupon.updated",
          targetType: "coupon",
          targetId: dto.id,
          details: {
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
            ...(input.usageLimit !== undefined ? { usageLimit: input.usageLimit } : {}),
            ...(input.perUserLimit !== undefined ? { perUserLimit: input.perUserLimit } : {}),
          },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Coupon update did not complete");
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteCoupon(id: string, actorId: string) {
  await assertAdminActor(actorId);
  if (!Types.ObjectId.isValid(id)) throw ApiError.validation("Invalid coupon id");
  const Coupon = await getCouponModel();
  const Redemption = await getCouponRedemptionModel();
  const session = await (await connectMongoose()).startSession();
  try {
    await session.withTransaction(async () => {
      if (await Redemption.exists({ couponId: id }).session(session)) {
        throw ApiError.conflict("Coupon has redemptions and cannot be deleted");
      }
      const deleted = await Coupon.findOneAndDelete({ _id: id, isTestData: { $ne: true } }, { session });
      if (!deleted) throw ApiError.notFound("Coupon not found");
      await recordAdminAction(
        actorId,
        {
          action: "coupon.deleted",
          targetType: "coupon",
          targetId: id,
        },
        session,
      );
    });
  } finally {
    await session.endSession();
  }
}
