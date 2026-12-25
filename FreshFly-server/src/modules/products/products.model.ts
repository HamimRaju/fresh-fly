import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const PRODUCT_STATUSES = ["active", "draft", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const productImageAssetSchema = new Schema(
  {
    provider: { type: String, enum: ["cloudinary"], required: true },
    url: { type: String, required: true, maxlength: 2048 },
    publicId: { type: String, required: true, maxlength: 512 },
    format: { type: String, enum: ["jpeg", "png", "webp"], required: true },
    width: { type: Number, required: true, min: 1, max: 6000 },
    height: { type: Number, required: true, min: 1, max: 6000 },
    bytes: { type: Number, required: true, min: 1 },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

export const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    /** Globally unique public lookup key; new slugs are store-qualified. */
    slug: { type: String, required: true, unique: true, index: true },
    sku: { type: String, trim: true, uppercase: true, default: null },
    unit: { type: String, required: true, trim: true, maxlength: 50 },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    images: { type: [String], default: [] },
    /** Metadata for the currently uploaded primary Cloudinary image, if any. */
    imageAsset: { type: productImageAssetSchema, default: undefined },
    /** Integer poisha (minor units, BDT) — never float taka (decision D2). */
    pricePoisha: { type: Number, required: true, min: 0 },
    compareAtPoisha: { type: Number, default: null, min: 0 },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true, index: true },
    stockQty: { type: Number, default: 0, min: 0 },
    reservedQty: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: PRODUCT_STATUSES, default: "draft", index: true },
    // Internal aggregate accumulator; ratingAvg/reviewCount below are the exposed roll-up.
    ratingSum: { type: Number, default: 0 },
    ratingAvg: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0, min: 0 },
    badges: { type: [String], default: [] },
    nutrition: { type: Schema.Types.Mixed, default: undefined },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

productSchema.index({ storeId: 1, status: 1 });
productSchema.index(
  { storeId: 1, sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $type: "string" } } },
);
productSchema.index({ categoryId: 1, status: 1 });
productSchema.index({ pricePoisha: 1 });

export type ProductDoc = InferSchemaType<typeof productSchema>;
export type ProductLean = ProductDoc & { _id: unknown };
export type ProductImageAsset = {
  provider: "cloudinary";
  url: string;
  publicId: string;
  format: "jpeg" | "png" | "webp";
  width: number;
  height: number;
  bytes: number;
  createdAt: Date;
};

export function getProductModel() {
  return getModel<ProductDoc>("Product", (conn) => conn.model<ProductDoc>("Product", productSchema));
}

/** Available (unreserved) quantity — the single derivation used everywhere. */
export function availableQty(doc: { stockQty: number; reservedQty: number }): number {
  return Math.max(0, doc.stockQty - doc.reservedQty);
}

/** Discount ratio (0..1) for the `discount` sort; 0 when not on sale. */
export function discountRatio(doc: { pricePoisha: number; compareAtPoisha?: number | null }): number {
  if (!doc.compareAtPoisha || doc.compareAtPoisha <= doc.pricePoisha) return 0;
  return (doc.compareAtPoisha - doc.pricePoisha) / doc.compareAtPoisha;
}
