import { Router } from "express";
import { sendList, sendSuccess, buildMeta } from "../../common/envelope.js";
import { ApiError } from "../../common/api-error.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireAdmin, requireStoreManager } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { z } from "zod";
import {
  adminStoreQuerySchema,
  adminUpdateStoreSchema,
  createStoreSchema,
  publicStoreQuerySchema,
  updateOwnStoreSchema,
  type AdminUpdateStoreInput,
  type CreateStoreInput,
  type UpdateOwnStoreInput,
} from "./stores.validator.js";
import * as service from "./stores.service.js";

/** Public store reads. */
export const storesRouter = Router();
storesRouter.get("/", validate({ query: publicStoreQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as { q?: string; area?: string; page: number; limit: number };
    const { items, total } = await service.listPublicStores(q);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

/** Manager's own store profile. */
export const storeManagerStoreRouter = Router();
storeManagerStoreRouter.use(authenticate, requireAuth, requireStoreManager);
const emptyManagerQuerySchema = z.object({}).strict();
const managerStoreWriteLimiter = createRateLimiter({ label: "store-manager-store-write", windowMs: 60_000, max: 30 });

storeManagerStoreRouter.get("/", validate({ query: emptyManagerQuerySchema }), async (req, res, next) => {
  try {
    if (!req.authUser?.storeId) throw ApiError.forbidden("No store assigned to this manager");
    const store = await service.findStoreBySlugOrId(req.authUser.storeId);
    if (!store) throw ApiError.notFound("Store not found");
    sendSuccess(res, service.toStoreDto(store));
  } catch (err) {
    next(err);
  }
});

storeManagerStoreRouter.put(
  "/",
  managerStoreWriteLimiter,
  validate({ query: emptyManagerQuerySchema, body: updateOwnStoreSchema }),
  async (req, res, next) => {
  try {
    if (!req.authUser?.storeId) throw ApiError.forbidden("No store assigned to this manager");
    const dto = await service.updateOwnStore(
      req.authUser.storeId,
      req.validated!.body as UpdateOwnStoreInput,
    );
    sendSuccess(res, dto);
  } catch (err) {
    next(err);
  }
  },
);

/** Admin store management. */
export const adminStoresRouter = Router();
adminStoresRouter.use(authenticate, requireAuth, requireAdmin);

adminStoresRouter.get("/", validate({ query: adminStoreQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as { status?: "pending" | "verified" | "rejected" | "suspended"; page: number; limit: number };
    const { items, total } = await service.listAdminStores(q, req.authUser!.id);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

adminStoresRouter.post("/", validate({ body: createStoreSchema }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.createStore(req.validated!.body as CreateStoreInput, req.authUser!.id), 201);
  } catch (err) {
    next(err);
  }
});

adminStoresRouter.patch("/:id", validate({ body: adminUpdateStoreSchema }), async (req, res, next) => {
  try {
    const dto = await service.adminUpdateStore(
      String(req.params.id),
      req.validated!.body as AdminUpdateStoreInput,
      req.authUser!.id,
    );
    sendSuccess(res, dto);
  } catch (err) {
    next(err);
  }
});
