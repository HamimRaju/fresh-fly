import { Router } from "express";
import { z } from "zod";
import { ApiError } from "../../common/api-error.js";
import { sendList, sendSuccess, buildMeta } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireAdmin, requireCustomer, requireStoreManager } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import {
  adminListQuerySchema,
  adminUpdateProductSchema,
  bulkUpdateProductsSchema,
  createProductSchema,
  managerListQuerySchema,
  shopQuerySchema,
  updateProductSchema,
  type BulkUpdateInput,
  type CreateProductInput,
  type ShopQuery,
  type UpdateProductInput,
} from "./products.validator.js";
import * as service from "./products.service.js";
import * as reviewsService from "../reviews/reviews.service.js";
import { replaceManagerProductImage } from "./product-image-upload.js";
import { parseProductImageMultipart } from "./product-image-multipart.js";
import { validateProductImage } from "./product-image.validator.js";

const reviewCreateSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict();

const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const emptyManagerQuerySchema = z.object({}).strict();

/** Public catalogue + reviews. */
export const productsRouter = Router();

productsRouter.get("/", validate({ query: shopQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as ShopQuery;
    const { items, total } = await service.listPublicProducts(q);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/:id", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getPublicProduct(String(req.params.id)));
  } catch (err) {
    next(err);
  }
});

productsRouter.get(
  "/:id/reviews",
  validate({ query: reviewListQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.validated!.query as { page: number; limit: number };
      // Aggregates ride on the product detail DTO (ratingAvg/reviewCount).
      const { items, total } = await reviewsService.listReviews(String(req.params.id), q.page, q.limit);
      sendList(res, items, buildMeta(q.page, q.limit, total));
    } catch (err) {
      next(err);
    }
  },
);

productsRouter.post(
  "/:id/reviews",
  authenticate,
  requireAuth,
  requireCustomer,
  validate({ body: reviewCreateSchema }),
  async (req, res, next) => {
    try {
      const dto = await reviewsService.createReview(
        String(req.params.id),
        req.authUser!.id,
        req.validated!.body as { rating: number; comment?: string },
      );
      sendSuccess(res, dto, 201);
    } catch (err) {
      next(err);
    }
  },
);

/** Manager product management — always scoped to the session's assigned store. */
export const storeManagerProductsRouter = Router();
storeManagerProductsRouter.use(authenticate, requireAuth, requireStoreManager);
const managerWriteLimiter = createRateLimiter({ label: "store-manager-product-write", windowMs: 60_000, max: 60 });
const managerImageUploadLimiter = createRateLimiter({
  label: "store-manager-product-image-upload",
  windowMs: 60_000,
  max: 10,
});
const productIdParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const emptyImageQuerySchema = z.object({}).strict();

storeManagerProductsRouter.get("/", validate({ query: managerListQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as {
      q?: string;
      category?: string;
      status?: "active" | "draft" | "archived";
      page: number;
      limit: number;
    };
    const { items, total } = await service.listManagerProducts(req.authUser!.storeId, q);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

storeManagerProductsRouter.post(
  "/",
  managerWriteLimiter,
  validate({ query: emptyManagerQuerySchema, body: createProductSchema }),
  async (req, res, next) => {
  try {
    const dto = await service.createManagerProduct(
      req.authUser!.storeId,
      req.authUser!.id,
      req.validated!.body as CreateProductInput,
    );
    sendSuccess(res, dto, 201);
  } catch (err) {
    next(err);
  }
  },
);

// Bulk must be registered before /:id so "bulk" is not captured as an id.
storeManagerProductsRouter.patch(
  "/bulk",
  managerWriteLimiter,
  validate({ query: emptyManagerQuerySchema, body: bulkUpdateProductsSchema }),
  async (req, res, next) => {
    try {
      const items = await service.bulkUpdateManagerProducts(
        req.authUser!.storeId,
        req.validated!.body as BulkUpdateInput,
      );
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  },
);

storeManagerProductsRouter.get(
  "/:id",
  validate({ params: productIdParamsSchema, query: emptyManagerQuerySchema }),
  async (req, res, next) => {
  try {
    sendSuccess(res, await service.getManagerProduct(req.authUser!.storeId, String(req.params.id)));
  } catch (err) {
    next(err);
  }
  },
);

storeManagerProductsRouter.patch(
  "/:id",
  managerWriteLimiter,
  validate({ params: productIdParamsSchema, query: emptyManagerQuerySchema, body: updateProductSchema }),
  async (req, res, next) => {
  try {
    const dto = await service.updateManagerProduct(
      req.authUser!.storeId,
      String(req.params.id),
      req.validated!.body as UpdateProductInput,
    );
    sendSuccess(res, dto);
  } catch (err) {
    next(err);
  }
  },
);

/** Authenticated manager upload; product ownership is rechecked in the service. */
storeManagerProductsRouter.post(
  "/:id/images",
  managerImageUploadLimiter,
  validate({ params: productIdParamsSchema, query: emptyImageQuerySchema }),
  parseProductImageMultipart,
  async (req, res, next) => {
    try {
      if (!req.file) throw ApiError.validation("Choose an image file to upload.");
      const image = await validateProductImage(req.file.buffer, req.file.mimetype);
      const product = await replaceManagerProductImage(
        req.authUser!.storeId,
        String(req.params.id),
        image,
      );
      sendSuccess(res, product);
    } catch (err) {
      next(err);
    }
  },
);

storeManagerProductsRouter.delete(
  "/:id",
  managerWriteLimiter,
  validate({ params: productIdParamsSchema, query: emptyManagerQuerySchema }),
  async (req, res, next) => {
  try {
    const dto = await service.archiveManagerProduct(req.authUser!.storeId, String(req.params.id));
    sendSuccess(res, dto);
  } catch (err) {
    next(err);
  }
  },
);

/** Admin product moderation. */
export const adminProductsRouter = Router();
adminProductsRouter.use(authenticate, requireAuth, requireAdmin);

adminProductsRouter.get("/", validate({ query: adminListQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as {
      status?: "active" | "draft" | "archived";
      storeId?: string;
      page: number;
      limit: number;
    };
    const { items, total } = await service.listAdminProducts(q, req.authUser!.id);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.patch(
  "/:id",
  validate({ body: adminUpdateProductSchema }),
  async (req, res, next) => {
    try {
      const status = (req.validated!.body as { status: "active" | "draft" | "archived" }).status;
      sendSuccess(res, await service.adminUpdateProduct(String(req.params.id), status, req.authUser!.id));
    } catch (err) {
      next(err);
    }
  },
);
