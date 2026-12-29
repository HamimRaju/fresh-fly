import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { escapeRegExp } from "../../common/model-registry.js";
import { getProductModel, type ProductLean } from "../products/products.model.js";
import { resolveCategoryFilter, toProductDto } from "../products/products.service.js";
import { getStockAdjustmentModel } from "./inventory.model.js";
import type { InventoryListQuery, StockAdjustmentInput } from "./inventory.validator.js";

export const MAX_STOCK_QTY = 1_000_000;
export const LOW_STOCK_THRESHOLD_QTY = 5;

function requireAssignedStore(storeId: string | null): string {
  if (!storeId) throw ApiError.forbidden("No store assigned to this manager");
  return storeId;
}

function isTransientTransactionError(err: unknown): boolean {
  const e = err as { code?: number; errorLabels?: string[] };
  return e?.code === 112 || e?.code === 251 || e?.errorLabels?.includes("TransientTransactionError") === true;
}

export async function listStoreInventory(storeId: string | null, query: InventoryListQuery) {
  const scopedStoreId = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const filter: Record<string, unknown> = { storeId: scopedStoreId, isTestData: { $ne: true } };
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ name: rx }, { description: rx }, { sku: rx }];
  }
  const categoryId = await resolveCategoryFilter(query.category);
  if (categoryId) filter.categoryId = categoryId;
  if (query.lowStock === true) {
    filter.status = "active";
    filter.$expr = {
      $lte: [{ $subtract: ["$stockQty", "$reservedQty"] }, LOW_STOCK_THRESHOLD_QTY],
    };
  }
  if (query.lowStock === false) {
    filter.$expr = {
      $gt: [{ $subtract: ["$stockQty", "$reservedQty"] }, LOW_STOCK_THRESHOLD_QTY],
    };
  }
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Product.find(filter).sort({ stockQty: 1, updatedAt: -1 }).skip(skip).limit(query.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return {
    items: (docs as unknown as ProductLean[]).map((doc) => ({
      ...toProductDto(doc),
      lowStock:
        doc.status === "active" &&
        doc.stockQty - doc.reservedQty <= LOW_STOCK_THRESHOLD_QTY,
    })),
    total,
    lowStockThresholdQty: LOW_STOCK_THRESHOLD_QTY,
  };
}

export interface StockAdjustmentDto {
  id: string;
  storeId: string;
  productId: string;
  actorId: string;
  delta: number;
  previousQty: number;
  newQty: number;
  reason: string;
  createdAt: Date;
}

function toAdjustmentDto(doc: Record<string, any>): StockAdjustmentDto {
  return {
    id: String(doc._id),
    storeId: String(doc.storeId),
    productId: String(doc.productId),
    actorId: String(doc.actorId),
    delta: doc.delta,
    previousQty: doc.previousQty,
    newQty: doc.newQty,
    reason: doc.reason,
    createdAt: doc.createdAt,
  };
}

export async function adjustStoreProductStock(
  storeId: string | null,
  actorId: string,
  productId: string,
  input: StockAdjustmentInput,
): Promise<{ product: ReturnType<typeof toProductDto>; adjustment: StockAdjustmentDto }> {
  const scopedStoreId = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const Adjustment = await getStockAdjustmentModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  const result: { value?: { product: ProductLean; adjustment: Record<string, any> } } = {};
  try {
    await session.withTransaction(async () => {
      const current = (await Product.findOne({ _id: productId, storeId: scopedStoreId, isTestData: { $ne: true } })
        .session(session)
        .lean()) as ProductLean | null;
      if (!current) throw ApiError.notFound("Product not found");

      const expectedQty = current.stockQty + input.delta;
      if (expectedQty > MAX_STOCK_QTY || expectedQty < 0) {
        throw ApiError.conflict("Stock adjustment is outside the allowed quantity range");
      }

      const updated = (await Product.findOneAndUpdate(
        {
          _id: current._id,
          storeId: new Types.ObjectId(scopedStoreId),
          isTestData: { $ne: true },
          $expr: {
            $and: [
              { $gte: [{ $add: ["$stockQty", input.delta] }, "$reservedQty"] },
              { $gte: [{ $add: ["$stockQty", input.delta] }, 0] },
              { $lte: [{ $add: ["$stockQty", input.delta] }, MAX_STOCK_QTY] },
            ],
          },
        },
        { $inc: { stockQty: input.delta } },
        { new: true, runValidators: true, session },
      ).lean()) as ProductLean | null;
      if (!updated) {
        throw ApiError.conflict("Stock adjustment would violate reserved stock or quantity limits");
      }

      const audit = new Adjustment({
        storeId: new Types.ObjectId(scopedStoreId),
        productId: new Types.ObjectId(String(current._id)),
        actorId: new Types.ObjectId(actorId),
        delta: input.delta,
        previousQty: current.stockQty,
        newQty: updated.stockQty,
        reason: input.reason,
      });
      await audit.save({ session });
      result.value = { product: updated, adjustment: audit.toObject() as Record<string, any> };
    });
    if (!result.value) throw ApiError.internal("Stock adjustment did not complete");
    return {
      product: toProductDto(result.value.product),
      adjustment: toAdjustmentDto(result.value.adjustment),
    };
  } catch (err) {
    if (isTransientTransactionError(err)) {
      throw ApiError.conflict("Inventory is being updated concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function listStoreProductAdjustments(
  storeId: string | null,
  productId: string,
  query: { page: number; limit: number },
) {
  const scopedStoreId = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const Adjustment = await getStockAdjustmentModel();
  const exists = await Product.exists({ _id: productId, storeId: scopedStoreId });
  if (!exists) throw ApiError.notFound("Product not found");
  const filter = { storeId: scopedStoreId, productId };
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Adjustment.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.limit).lean(),
    Adjustment.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => toAdjustmentDto(doc as Record<string, any>)), total };
}

