import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const cartItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1, max: 1_000_000 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

export const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] },
    /** Applied coupon code (UPPERCASE) or null. Stored value only — discount is always recomputed server-side. */
    couponCode: { type: String, default: null, uppercase: true, trim: true, maxlength: 40 },
  },
  { timestamps: true },
);

export type CartDoc = InferSchemaType<typeof cartSchema>;
export type CartItemDoc = InferSchemaType<typeof cartItemSchema>;

export function getCartModel() {
  return getModel<CartDoc>("Cart", (conn) => conn.model<CartDoc>("Cart", cartSchema));
}
