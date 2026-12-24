import { Router } from "express";
import { buildMeta, sendList, sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireStoreManager } from "../../middlewares/authorize.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { validate } from "../../middlewares/validate.js";
import * as service from "./store-manager.service.js";
import {
  emptyQuerySchema,
  fulfilmentTransitionSchema,
  storeOrderListQuerySchema,
  storeOrderParamsSchema,
  storeReportQuerySchema,
  storeTransactionsQuerySchema,
  type StoreOrderListQuery,
  type StoreReportQuery,
  type StoreTransactionsQuery,
} from "./store-manager.validator.js";

export const storeManagerRouter = Router();
storeManagerRouter.use(authenticate, requireAuth, requireStoreManager);

const managerWriteLimiter = createRateLimiter({
  label: "store-manager-fulfilment-write",
  windowMs: 60_000,
  max: 30,
});

storeManagerRouter.get(
  "/dashboard",
  validate({ query: emptyQuerySchema }),
  async (req, res, next) => {
    try {
      sendSuccess(res, await service.getStoreDashboard(req.authUser!.storeId));
    } catch (err) {
      next(err);
    }
  },
);

async function reportHandler(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  try {
    const query = req.validated!.query as StoreReportQuery;
    sendSuccess(res, await service.getStoreReport(req.authUser!.storeId, query));
  } catch (err) {
    next(err);
  }
}

storeManagerRouter.get("/reports", validate({ query: storeReportQuerySchema }), reportHandler);
// API_SPECIFICATION's existing sales name is retained as a contract alias.
storeManagerRouter.get("/sales", validate({ query: storeReportQuerySchema }), reportHandler);

storeManagerRouter.get(
  "/transactions",
  validate({ query: storeTransactionsQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.validated!.query as StoreTransactionsQuery;
      const { items, total } = await service.listStoreTransactions(req.authUser!.storeId, query);
      sendList(res, items, buildMeta(query.page, query.limit, total));
    } catch (err) {
      next(err);
    }
  },
);

storeManagerRouter.get(
  "/orders",
  validate({ query: storeOrderListQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.validated!.query as StoreOrderListQuery;
      const { items, total } = await service.listStoreOrders(req.authUser!.storeId, query);
      sendList(res, items, buildMeta(query.page, query.limit, total));
    } catch (err) {
      next(err);
    }
  },
);

storeManagerRouter.get(
  "/orders/:id",
  validate({ params: storeOrderParamsSchema, query: emptyQuerySchema }),
  async (req, res, next) => {
    try {
      sendSuccess(res, await service.getStoreOrder(req.authUser!.storeId, String(req.params.id)));
    } catch (err) {
      next(err);
    }
  },
);

storeManagerRouter.patch(
  "/orders/:id/fulfilment",
  managerWriteLimiter,
  validate({
    params: storeOrderParamsSchema,
    query: emptyQuerySchema,
    body: fulfilmentTransitionSchema,
  }),
  async (req, res, next) => {
    try {
      const body = req.validated!.body as { status: "processing" | "out_for_delivery" | "delivered" };
      sendSuccess(
        res,
        await service.transitionStoreFulfilment(
          req.authUser!.storeId,
          String(req.params.id),
          body.status,
        ),
      );
    } catch (err) {
      next(err);
    }
  },
);
