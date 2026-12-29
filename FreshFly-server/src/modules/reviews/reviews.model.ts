import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const reviewSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
    // Set only by the orders module (Phase 4) when a delivered purchase is
    // verified; always false until then — never client-settable.
    verifiedPurchase: { type: Boolean, default: false },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { timestamps: true },
);

reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });

export type ReviewDoc = InferSchemaType<typeof reviewSchema>;

export function getReviewModel() {
  return getModel<ReviewDoc>("Review", (conn) => conn.model<ReviewDoc>("Review", reviewSchema));
}
