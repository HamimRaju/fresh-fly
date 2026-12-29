import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const COUPON_TYPES = ["fixed", "percent"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const couponSchema = new Schema(
  {
    /** Stored UPPERCASE; uniqueness enforced case-insensitively by normalization. */
    code: { type: String, required: true, unique: true, index: true, trim: true, uppercase: true, maxlength: 40 },
    type: { type: String, enum: COUPON_TYPES, required: true },
    /** Fixed discount in poisha (type=fixed). */
    valuePoisha: { type: Number, default: null, min: 0 },
    /** Whole percent 1–100 (type=percent). Integer arithmetic, half-up rounding. */
    valuePercent: { type: Number, default: null, min: 1, max: 100 },
    /** Optional discount ceiling in poisha (applied after %/fixed). */
    maxDiscountPoisha: { type: Number, default: null, min: 0 },
    /** Minimum eligible subtotal in poisha to qualify. */
    minSubtotalPoisha: { type: Number, default: null, min: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
    /** Global redemption cap; null = unlimited. Enforced atomically at redemption. */
    usageLimit: { type: Number, default: null, min: 1 },
    /** Per-customer redemption cap; null = unlimited. */
    perUserLimit: { type: Number, default: null, min: 1 },
    /** Maintained ONLY by the transactional redemption path (Phase 4 orders + tests). */
    usedCount: { type: Number, default: 0, min: 0 },
    /** Empty = applies to the whole cart; otherwise only these products/stores count. */
    applicableProductIds: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
    applicableStoreIds: { type: [{ type: Schema.Types.ObjectId, ref: "Store" }], default: [] },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { timestamps: true },
);

export type CouponDoc = InferSchemaType<typeof couponSchema>;

export function getCouponModel() {
  return getModel<CouponDoc>("Coupon", (conn) => conn.model<CouponDoc>("Coupon", couponSchema));
}

/**
 * Redemption ledger rows — created ONLY at order placement (Phase 4) via
 * `tryRedeemCoupon`, never by cart apply/validation. `orderId` is set by
 * the orders module; nullable here so the transactional primitive can be
 * exercised/tested before orders exist.
 */
export const couponRedemptionSchema = new Schema(
  {
    couponId: { type: Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    discountPoisha: { type: Number, required: true, min: 0 },
    subtotalPoisha: { type: Number, required: true, min: 0 },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { timestamps: true },
);

couponRedemptionSchema.index({ couponId: 1, userId: 1 });

export type CouponRedemptionDoc = InferSchemaType<typeof couponRedemptionSchema>;

export function getCouponRedemptionModel() {
  return getModel<CouponRedemptionDoc>("CouponRedemption", (conn) =>
    conn.model<CouponRedemptionDoc>("CouponRedemption", couponRedemptionSchema),
  );
}
