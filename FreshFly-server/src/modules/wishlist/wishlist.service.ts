import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { getProductModel, availableQty, type ProductLean } from "../products/products.model.js";
import { getStoreModel } from "../stores/stores.model.js";
import { getWishlistModel } from "./wishlist.model.js";

export interface WishlistItemDto {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string | null;
  pricePoisha: number;
  availableQty: number;
  inStock: boolean;
  unavailable: boolean;
  unavailableReason?: string;
}

/** Wishlist is user-scoped; items are retained through stock-out (flagged, never dropped implicitly). */
export async function getWishlist(userId: string): Promise<WishlistItemDto[]> {
  const Wishlist = await getWishlistModel();
  const doc = await Wishlist.findOne({ userId }).lean();
  if (!doc || (doc.productIds ?? []).length === 0) return [];

  const Product = await getProductModel();
  const Store = await getStoreModel();
  const products = await Product.find({ _id: { $in: doc.productIds }, isTestData: { $ne: true } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p as unknown as ProductLean]));
  const storeIds = [...new Set(products.map((p) => String(p.storeId)))];
  const stores = await Store.find({ _id: { $in: storeIds } }).select("status").lean();
  const storeStatus = new Map(stores.map((s) => [String(s._id), s.status]));

  return (doc.productIds as Types.ObjectId[]).map((pid) => {
    const product = byId.get(String(pid));
    if (!product) {
      return {
        productId: String(pid), slug: "", name: "(removed)", unit: "", image: null,
        pricePoisha: 0, availableQty: 0, inStock: false, unavailable: true, unavailableReason: "not_found",
      };
    }
    const available = availableQty(product);
    let reason: string | undefined;
    if (product.status !== "active") reason = "not_active";
    else if (storeStatus.get(String(product.storeId)) === "suspended" || !storeStatus.has(String(product.storeId))) reason = "store_suspended";
    return {
      productId: String(pid),
      slug: product.slug,
      name: product.name,
      unit: product.unit,
      image: product.images?.[0] ?? null,
      pricePoisha: product.pricePoisha,
      availableQty: available,
      inStock: available > 0 && !reason,
      unavailable: reason !== undefined,
      ...(reason ? { unavailableReason: reason } : {}),
    };
  });
}

/** Idempotent add. Product must exist, be active, and its store not suspended (stock may be 0). */
export async function addToWishlist(userId: string, productId: string): Promise<WishlistItemDto[]> {
  if (!Types.ObjectId.isValid(productId) || !/^[a-f\d]{24}$/i.test(productId)) {
    throw ApiError.validation("Invalid productId");
  }
  const Product = await getProductModel();
  const product = (await Product.findOne({ _id: productId, isTestData: { $ne: true } }).lean()) as ProductLean | null;
  if (!product) throw ApiError.notFound("Product not found");
  if (product.status !== "active") throw ApiError.conflict("Product is unavailable");
  const Store = await getStoreModel();
  const store = await Store.findById(product.storeId).select("status").lean();
  if (!store || store.status === "suspended") throw ApiError.conflict("Product is unavailable (store suspended)");

  const Wishlist = await getWishlistModel();
  await Wishlist.findOneAndUpdate(
    { userId },
    { $addToSet: { productIds: product._id } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return getWishlist(userId);
}

/** Idempotent remove. */
export async function removeFromWishlist(userId: string, productId: string): Promise<WishlistItemDto[]> {
  if (!Types.ObjectId.isValid(productId) || !/^[a-f\d]{24}$/i.test(productId)) {
    throw ApiError.validation("Invalid productId");
  }
  const Wishlist = await getWishlistModel();
  await Wishlist.findOneAndUpdate({ userId }, { $pull: { productIds: productId } });
  return getWishlist(userId);
}
