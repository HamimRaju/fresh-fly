import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    image: { type: String, trim: true, maxlength: 2048, default: null },
    sortOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type CategoryDoc = InferSchemaType<typeof categorySchema>;
export type CategoryModel = Awaited<ReturnType<typeof getCategoryModel>>;

export function getCategoryModel() {
  return getModel<CategoryDoc>("Category", (conn) => conn.model<CategoryDoc>("Category", categorySchema));
}
