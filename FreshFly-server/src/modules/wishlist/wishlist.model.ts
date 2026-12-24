import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const wishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    productIds: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
  },
  { timestamps: true },
);

export type WishlistDoc = InferSchemaType<typeof wishlistSchema>;

export function getWishlistModel() {
  return getModel<WishlistDoc>("Wishlist", (conn) => conn.model<WishlistDoc>("Wishlist", wishlistSchema));
}
