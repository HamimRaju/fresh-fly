import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

/** Immutable audit record for a manager-initiated stock change. */
export const stockAdjustmentSchema = new Schema(
  {
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    delta: { type: Number, required: true },
    previousQty: { type: Number, required: true, min: 0 },
    newQty: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true, maxlength: 250 },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { timestamps: true },
);

stockAdjustmentSchema.index({ storeId: 1, createdAt: -1 });
stockAdjustmentSchema.index({ storeId: 1, productId: 1, createdAt: -1 });

export type StockAdjustmentDoc = InferSchemaType<typeof stockAdjustmentSchema>;

export function getStockAdjustmentModel() {
  return getModel<StockAdjustmentDoc>("StockAdjustment", (conn) =>
    conn.model<StockAdjustmentDoc>("StockAdjustment", stockAdjustmentSchema),
  );
}
