import { randomUUID } from "node:crypto";
import { ApiError } from "../../common/api-error.js";
import { getDb } from "../../config/db.js";
import { deleteProductImageFromCloudinary, isManagedProductImage, uploadProductImageToCloudinary, type CloudinaryProductImage, type ValidatedProductImage } from "../../integrations/cloudinary/cloudinary.js";
import { getCategoryModel } from "../categories/categories.model.js";
import { getOrderModel } from "../orders/orders.model.js";
import { getStoreModel } from "../stores/stores.model.js";
import { getProductModel, type ProductImageAsset, type ProductLean } from "./products.model.js";
import {
  loadManagerProductForImageUpload,
  persistManagerProductImage,
  toProductDto,
  type ProductDto,
} from "./products.service.js";

export interface ReplaceableProduct {
  id: string;
  storeId: string;
  images: string[];
  imageAsset?: ProductImageAsset;
  updatedAt: Date;
}

export function replacePrimaryImage(images: readonly string[], url: string): string[] {
  return [url, ...images.slice(1).filter((image) => image !== url)];
}

export async function loadManagerProductImageTarget<TProduct>(
  storeId: string | null,
  productId: string,
  findInStore: (productId: string, storeId: string) => Promise<TProduct | null>,
): Promise<TProduct> {
  if (!storeId) throw ApiError.forbidden("No store assigned to this manager");
  const product = await findInStore(productId, storeId);
  if (!product) throw ApiError.notFound("Product not found");
  return product;
}

interface ReplacementDependencies<TProduct> {
  persist: (images: string[], asset: CloudinaryProductImage) => Promise<TProduct | null>;
  isReferenced: (asset: ProductImageAsset) => Promise<boolean>;
  deleteAsset: (asset: Pick<CloudinaryProductImage, "provider" | "publicId">) => Promise<void>;
}

/** Persistence-first replacement; cleanup is attempted only for unreferenced managed assets. */
export async function persistProductImageReplacement<TProduct extends { imageAsset?: ProductImageAsset | null }>(
  existing: ReplaceableProduct,
  uploaded: CloudinaryProductImage,
  dependencies: ReplacementDependencies<TProduct>,
): Promise<TProduct> {
  let saved: TProduct | null;
  try {
    saved = await dependencies.persist(replacePrimaryImage(existing.images, uploaded.url), uploaded);
  } catch (error) {
    await dependencies.deleteAsset(uploaded).catch(() => undefined);
    throw error;
  }
  if (!saved) {
    await dependencies.deleteAsset(uploaded).catch(() => undefined);
    throw ApiError.conflict("Product changed while the image was uploading. Please retry.");
  }

  const previous = existing.imageAsset;
  if (
    previous &&
    previous.publicId !== uploaded.publicId &&
    isManagedProductImage(previous)
  ) {
    try {
      if (!(await dependencies.isReferenced(previous))) await dependencies.deleteAsset(previous);
    } catch {
      // An unavailable reference check must retain the old asset rather than risk deleting a live image.
    }
  }
  return saved;
}

function toReplaceableProduct(doc: ProductLean): ReplaceableProduct {
  return {
    id: String(doc._id),
    storeId: String(doc.storeId),
    images: doc.images ?? [],
    ...(doc.imageAsset ? { imageAsset: doc.imageAsset } : {}),
    updatedAt: doc.updatedAt,
  };
}

async function imageIsReferenced(asset: ProductImageAsset, exceptProductId: string): Promise<boolean> {
  const Product = await getProductModel();
  const Order = await getOrderModel();
  const Category = await getCategoryModel();
  const Store = await getStoreModel();
  const references = await Promise.all([
    Product.exists({
      _id: { $ne: exceptProductId },
      $or: [{ "imageAsset.publicId": asset.publicId }, { "imageAsset.url": asset.url }, { images: asset.url }],
    }),
    Product.exists({
      _id: exceptProductId,
      $or: [{ "imageAsset.publicId": asset.publicId }, { "imageAsset.url": asset.url }, { images: asset.url }],
    }),
    Order.exists({ "items.image": asset.url }),
    Category.exists({ image: asset.url }),
    Store.exists({ $or: [{ logo: asset.url }, { cover: asset.url }] }),
    getDb().collection("user").findOne({ image: asset.url }, { projection: { _id: 1 } }),
  ]);
  return references.some(Boolean);
}

export async function replaceManagerProductImage(
  storeId: string | null,
  productId: string,
  image: ValidatedProductImage,
): Promise<ProductDto> {
  if (!/^[a-f\d]{24}$/i.test(productId)) throw ApiError.validation("Invalid product id");
  if (!storeId) throw ApiError.forbidden("No store assigned to this manager");

  const existingDoc = await loadManagerProductForImageUpload(storeId, productId);
  const existing = toReplaceableProduct(existingDoc);
  const folder = `freshfly/products/${storeId}/${productId}`;
  const uploaded = await uploadProductImageToCloudinary(image, folder, randomUUID());

  const saved = await persistProductImageReplacement(existing, uploaded, {
    persist: (images, asset) => persistManagerProductImage(existingDoc, images, asset),
    isReferenced: (asset) => imageIsReferenced(asset, productId),
    deleteAsset: deleteProductImageFromCloudinary,
  });
  return toProductDto(saved as unknown as ProductLean);
}
