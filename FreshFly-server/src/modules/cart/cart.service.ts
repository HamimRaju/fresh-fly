import { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { getProductModel, availableQty, type ProductLean } from "../products/products.model.js";
import { getStoreModel } from "../stores/stores.model.js";
import {
  previewCoupon,
  getCouponByCode,
  type CouponPreview,
} from "../coupons/coupons.service.js";
import { priceLines, type PricingBreakdown, type PricingLineInput } from "./pricing.service.js";
import { getCartModel, type CartDoc } from "./cart.model.js";

/**
 * Cart service (Phase 3). The authenticated user's id (from the session)
 * scopes every query — carts are never addressed by client-supplied ids.
 * Prices are resolved from MongoDB at read time; nothing monetary is stored
 * on the cart except the applied coupon code (discount always recomputed).
 */

export interface CartDto extends PricingBreakdown {
  coupon: {
    code: string;
    applied: boolean;
    type?: "fixed" | "percent";
    discountPoisha: number;
    reason?: string;
  } | null;
}

function assertValidProductId(productId: string): void {
  if (!Types.ObjectId.isValid(productId) || !/^[a-f\d]{24}$/i.test(productId)) {
    throw ApiError.validation("Invalid productId");
  }
}

/** Load a product for cart mutation: must exist, be active, store not suspended. */
async function loadCartableProduct(productId: string): Promise<ProductLean> {
  assertValidProductId(productId);
  const Product = await getProductModel();
  const product = (await Product.findOne({ _id: productId, isTestData: { $ne: true } }).lean()) as ProductLean | null;
  if (!product) throw ApiError.notFound("Product not found");
  if (product.status !== "active") throw ApiError.conflict("Product is unavailable");
  const Store = await getStoreModel();
  const store = await Store.findById(product.storeId).select("status").lean();
  if (!store || store.status === "suspended") {
    throw ApiError.conflict("Product is unavailable (store suspended)");
  }
  return product;
}

async function getOrCreateCart(userId: string) {
  const Cart = await getCartModel();
  const existing = await Cart.findOne({ userId });
  if (existing) return existing;
  return Cart.create({ userId, items: [], couponCode: null });
}

type ResolvedLine = PricingLineInput & { eligibleForCoupon: boolean };

/**
 * Resolve cart lines against current product/store documents. Exported for
 * Phase 4 checkout, which calls it with a transaction session so price and
 * availability reads are consistent with the stock reservation writes.
 */
export async function resolveLines(
  cart: CartDoc,
  session?: ClientSession,
): Promise<{ lines: ResolvedLine[]; couponDoc: Awaited<ReturnType<typeof getCouponByCode>> }> {
  const items = cart.items ?? [];
  if (items.length === 0) return { lines: [], couponDoc: cart.couponCode ? await getCouponByCode(cart.couponCode) : null };

  const Product = await getProductModel();
  const Store = await getStoreModel();
  const ids = items.map((i) => i.productId);
  const productQuery = Product.find({ _id: { $in: ids }, isTestData: { $ne: true } });
  if (session) productQuery.session(session);
  const products = await productQuery.lean();
  const byId = new Map(products.map((p) => [String(p._id), p as unknown as ProductLean]));
  const storeIds = [...new Set(products.map((p) => String(p.storeId)))];
  const storeQuery = Store.find({ _id: { $in: storeIds } }).select("status");
  if (session) storeQuery.session(session);
  const storeDocs = await storeQuery.lean();
  const storeStatus = new Map(storeDocs.map((s) => [String(s._id), s.status]));

  const lines: ResolvedLine[] = items.map((item) => {
    const product = byId.get(String(item.productId));
    const base = {
      productId: String(item.productId),
      quantity: item.quantity,
    };
    if (!product) {
      return {
        ...base, slug: "", name: "(removed)", unit: "", image: null, storeId: "",
        pricePoisha: 0, availableQty: 0, purchasable: false, eligibleForCoupon: false,
        unavailableReason: "not_found",
      };
    }
    const available = availableQty(product);
    let reason: string | undefined;
    if (product.status !== "active") reason = "not_active";
    else if (storeStatus.get(String(product.storeId)) === "suspended" || !storeStatus.has(String(product.storeId))) reason = "store_suspended";
    else if (available <= 0) reason = "out_of_stock";
    else if (available < item.quantity) reason = "insufficient_stock";
    return {
      ...base,
      slug: product.slug,
      name: product.name,
      unit: product.unit,
      image: product.images?.[0] ?? null,
      storeId: String(product.storeId),
      pricePoisha: product.pricePoisha,
      availableQty: available,
      purchasable: reason === undefined,
      eligibleForCoupon: reason === undefined,
      ...(reason ? { unavailableReason: reason } : {}),
    };
  });

  return { lines, couponDoc: cart.couponCode ? await getCouponByCode(cart.couponCode, session) : null };
}

/** Eligible subtotal for a coupon given restrictions (empty = whole purchasable subtotal). */
export function eligibleSubtotal(
  lines: ResolvedLine[],
  coupon: { applicableProductIds: unknown[]; applicableStoreIds: unknown[] } | null,
): number {
  const purchasable = lines.filter((l) => l.purchasable);
  if (!coupon || ((coupon.applicableProductIds?.length ?? 0) === 0 && (coupon.applicableStoreIds?.length ?? 0) === 0)) {
    return purchasable.reduce((s, l) => s + l.pricePoisha * l.quantity, 0);
  }
  const pids = new Set((coupon.applicableProductIds ?? []).map(String));
  const sids = new Set((coupon.applicableStoreIds ?? []).map(String));
  return purchasable
    .filter((l) => pids.has(l.productId) || sids.has(l.storeId))
    .reduce((s, l) => s + l.pricePoisha * l.quantity, 0);
}

export async function getCartDto(userId: string): Promise<CartDto> {
  const Cart = await getCartModel();
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart) {
    return { ...priceLines([]), coupon: null };
  }
  const { lines, couponDoc } = await resolveLines(cart as unknown as CartDoc);
  const eligible = eligibleSubtotal(lines, couponDoc as never);

  let coupon: CartDto["coupon"] = null;
  let discount = 0;
  if (cart.couponCode) {
    const preview: CouponPreview = await previewCoupon(cart.couponCode, userId, eligible);
    discount = preview.valid ? preview.discountPoisha : 0;
    coupon = {
      code: preview.code,
      applied: preview.valid,
      discountPoisha: discount,
      ...(preview.type ? { type: preview.type } : {}),
      ...(preview.reason ? { reason: preview.reason } : {}),
    };
  }
  return { ...priceLines(lines, { discountPoisha: discount }), coupon };
}

export async function addItem(userId: string, productId: string, quantity: number) {
  const product = await loadCartableProduct(productId);
  const available = availableQty(product);
  const cart = await getOrCreateCart(userId);
  const existing = (cart.items ?? []).find((i) => String(i.productId) === String(product._id));
  const nextQty = (existing?.quantity ?? 0) + quantity;
  if (available <= 0) throw ApiError.conflict("Product is out of stock");
  if (nextQty > available) {
    throw ApiError.conflict("Quantity exceeds available stock", { availableQty: available });
  }
  if (existing) existing.quantity = nextQty;
  else cart.items.push({ productId: product._id as never, quantity, addedAt: new Date() } as never);
  await cart.save();
  return getCartDto(userId);
}

export async function updateItemQuantity(userId: string, productId: string, quantity: number) {
  assertValidProductId(productId);
  const Cart = await getCartModel();
  const cart = await Cart.findOne({ userId });
  if (!cart) throw ApiError.notFound("Cart item not found");
  const idx = (cart.items ?? []).findIndex((i) => String(i.productId) === productId);
  if (idx === -1) throw ApiError.notFound("Cart item not found");

  if (quantity === 0) {
    cart.items.splice(idx, 1);
    await cart.save();
    return getCartDto(userId);
  }
  const product = await loadCartableProduct(productId);
  const available = availableQty(product);
  if (quantity > available) {
    throw ApiError.conflict("Quantity exceeds available stock", { availableQty: available });
  }
  cart.items[idx]!.quantity = quantity;
  await cart.save();
  return getCartDto(userId);
}

export async function removeItem(userId: string, productId: string) {
  assertValidProductId(productId);
  const Cart = await getCartModel();
  const cart = await Cart.findOne({ userId });
  if (!cart) throw ApiError.notFound("Cart item not found");
  const idx = (cart.items ?? []).findIndex((i) => String(i.productId) === productId);
  if (idx === -1) throw ApiError.notFound("Cart item not found");
  cart.items.splice(idx, 1);
  await cart.save();
  return getCartDto(userId);
}

export async function clearCart(userId: string) {
  const Cart = await getCartModel();
  await Cart.findOneAndUpdate({ userId }, { $set: { items: [], couponCode: null } }, { upsert: true });
  return getCartDto(userId);
}

/** Apply: validate against CURRENT eligible subtotal; stores code only (no redemption). */
export async function applyCoupon(userId: string, code: string) {
  const Cart = await getCartModel();
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart || (cart.items ?? []).length === 0) {
    throw ApiError.validation("Cannot apply a coupon to an empty cart");
  }
  const { lines } = await resolveLines(cart as unknown as CartDoc);
  const couponDoc = await getCouponByCode(code);
  const eligible = eligibleSubtotal(lines, couponDoc as never);
  const preview = await previewCoupon(code, userId, eligible);
  if (preview.reason === "not_found") throw ApiError.notFound("Coupon not found");
  if (!preview.valid) throw ApiError.validation(`Coupon is not valid: ${preview.reason}`);
  await Cart.findOneAndUpdate({ userId }, { $set: { couponCode: preview.code } });
  return getCartDto(userId);
}

export async function removeCoupon(userId: string) {
  const Cart = await getCartModel();
  await Cart.findOneAndUpdate({ userId }, { $set: { couponCode: null } }, { upsert: true });
  return getCartDto(userId);
}

/**
 * Guest-cart merge on login (business §3): quantities sum into existing
 * lines, capped at availability; conflicts are reported, never silent.
 */
export async function mergeGuestCart(userId: string, items: Array<{ productId: string; quantity: number }>) {
  const conflicts: Array<{ productId: string; requestedQuantity: number; appliedQuantity: number; reason: string }> = [];
  for (const item of items) {
    assertValidProductId(item.productId);
    const Product = await getProductModel();
    const product = (await Product.findOne({ _id: item.productId, isTestData: { $ne: true } }).lean()) as ProductLean | null;
    if (!product || product.status !== "active") {
      conflicts.push({ productId: item.productId, requestedQuantity: item.quantity, appliedQuantity: 0, reason: "unavailable" });
      continue;
    }
    const Store = await getStoreModel();
    const store = await Store.findById(product.storeId).select("status").lean();
    if (!store || store.status === "suspended") {
      conflicts.push({ productId: item.productId, requestedQuantity: item.quantity, appliedQuantity: 0, reason: "store_suspended" });
      continue;
    }
    const available = availableQty(product);
    const cart = await getOrCreateCart(userId);
    const existing = (cart.items ?? []).find((i) => String(i.productId) === item.productId);
    const current = existing?.quantity ?? 0;
    // Never shrink a line that already exceeds current availability: the cap is
    // the larger of stock and the existing quantity (stock drops are flagged on read).
    const applied = Math.max(0, Math.min(current + item.quantity, Math.max(available, current)));
    const addedTotal = current + item.quantity;
    if (applied < addedTotal) {
      conflicts.push({
        productId: item.productId,
        requestedQuantity: item.quantity,
        appliedQuantity: Math.max(0, applied - current),
        reason: available <= 0 ? "out_of_stock" : "capped_at_stock",
      });
    }
    if (existing) existing.quantity = applied;
    else if (applied > 0) cart.items.push({ productId: product._id as never, quantity: applied, addedAt: new Date() } as never);
    if (applied === 0 && existing) {
      const idx = cart.items.findIndex((i) => String(i.productId) === item.productId);
      if (idx !== -1) cart.items.splice(idx, 1);
    }
    await cart.save();
  }
  return { cart: await getCartDto(userId), conflicts };
}

/** Validate a code against the caller's current cart (preview only). */
export async function validateCouponForCart(userId: string, code: string): Promise<CouponPreview> {
  const Cart = await getCartModel();
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart || (cart.items ?? []).length === 0) {
    throw ApiError.validation("Cart is empty");
  }
  const { lines } = await resolveLines(cart as unknown as CartDoc);
  const couponDoc = await getCouponByCode(code);
  const eligible = eligibleSubtotal(lines, couponDoc as never);
  const preview = await previewCoupon(code, userId, eligible);
  if (preview.reason === "not_found") throw ApiError.notFound("Coupon not found");
  return preview;
}
