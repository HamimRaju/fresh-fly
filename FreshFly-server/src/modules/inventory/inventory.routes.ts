import { Router } from "express";
import { buildMeta, sendList, sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireStoreManager } from "../../middlewares/authorize.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { validate } from "../../middlewares/validate.js";
import { z } from "zod";
import {
  adjustmentListQuerySchema,
  inventoryListQuerySchema,
  inventoryProductParamsSchema,
  stockAdjustmentSchema,
  type InventoryListQuery,
  type StockAdjustmentInput,
} from "./inventory.validator.js";
import * as service from "./inventory.service.js";

export const storeManagerInventoryRouter = Router();
storeManagerInventoryRouter.use(authenticate, requireAuth, requireStoreManager);

const inventoryWriteLimiter = createRateLimiter({
  label: "store-manager-inventory-write",
  windowMs: 60_000,
  max: 30,
});
const emptyQuerySchema = z.object({}).strict();

storeManagerInventoryRouter.get("/", validate({ query: inventoryListQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as InventoryListQuery;
    const { items, total } = await service.listStoreInventory(req.authUser!.storeId, query);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});

storeManagerInventoryRouter.post(
  "/:productId/adjustments",
  inventoryWriteLimiter,
  validate({ params: inventoryProductParamsSchema, query: emptyQuerySchema, body: stockAdjustmentSchema }),
  async (req, res, next) => {
    try {
      const { productId } = req.validated!.params as { productId: string };
      const body = req.validated!.body as StockAdjustmentInput;
      sendSuccess(
        res,
        await service.adjustStoreProductStock(req.authUser!.storeId, req.authUser!.id, productId, body),
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

storeManagerInventoryRouter.get(
  "/:productId/adjustments",
  validate({ params: inventoryProductParamsSchema, query: adjustmentListQuerySchema }),
  async (req, res, next) => {
    try {
      const { productId } = req.validated!.params as { productId: string };
      const query = req.validated!.query as { page: number; limit: number };
      const { items, total } = await service.listStoreProductAdjustments(
        req.authUser!.storeId,
        productId,
        query,
      );
      sendList(res, items, buildMeta(query.page, query.limit, total));
    } catch (err) {
      next(err);
    }
  },
);
