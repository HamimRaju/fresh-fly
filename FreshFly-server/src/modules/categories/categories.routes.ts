import { Router } from "express";
import { z } from "zod";
import { sendList, sendSuccess } from "../../common/envelope.js";
import { buildMeta } from "../../common/envelope.js";
import { ApiError } from "../../common/api-error.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireAdmin } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "./categories.validator.js";
import * as service from "./categories.service.js";

const adminCategoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const categoriesRouter = Router();

/** GET /api/v1/categories — public, active only. */
categoriesRouter.get("/", async (_req, res, next) => {
  try {
    sendSuccess(res, await service.listPublicCategories());
  } catch (err) {
    next(err);
  }
});

const adminRouter = Router();
adminRouter.use(authenticate, requireAuth, requireAdmin);

adminRouter.get("/", validate({ query: adminCategoryQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as { page: number; limit: number };
    const { items, page, limit, total } = await service.listAdminCategories(query, req.authUser!.id);
    sendList(res, items, buildMeta(page, limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/", validate({ body: createCategorySchema }), async (req, res, next) => {
  try {
    const dto = await service.createCategory(req.validated!.body as CreateCategoryInput, req.authUser!.id);
    sendSuccess(res, dto, 201);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/:id", validate({ body: updateCategorySchema }), async (req, res, next) => {
  try {
    if (!req.params.id) throw ApiError.notFound("Category not found");
    const dto = await service.updateCategory(String(req.params.id), req.validated!.body as UpdateCategoryInput, req.authUser!.id);
    sendSuccess(res, dto);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/:id", async (req, res, next) => {
  try {
    await service.deleteCategory(String(req.params.id), req.authUser!.id);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

export const adminCategoriesRouter = adminRouter;
