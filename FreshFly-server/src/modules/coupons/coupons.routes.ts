import { Router } from "express";
import { sendList, sendSuccess, buildMeta } from "../../common/envelope.js";
import { ApiError } from "../../common/api-error.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireAdmin, requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { paginationSchema } from "../../common/pagination.js";
import {
  createCouponSchema,
  updateCouponSchema,
  validateCouponBodySchema,
  type CreateCouponInput,
  type UpdateCouponInput,
} from "./coupons.validator.js";
import * as service from "./coupons.service.js";
import { validateCouponForCart } from "../cart/cart.service.js";

/** Customer coupon preview: `POST /api/v1/coupons/validate` against the caller's current cart. Never consumes a use. */
export const couponsRouter = Router();

couponsRouter.post(
  "/validate",
  authenticate,
  requireAuth,
  requireCustomer,
  validate({ body: validateCouponBodySchema }),
  async (req, res, next) => {
    try {
      const body = req.validated!.body as { code: string };
      const preview = await validateCouponForCart(req.authUser!.id, body.code);
      if (!preview.valid) {
        if (preview.reason === "not_found") throw ApiError.notFound("Coupon not found");
        throw ApiError.validation(`Coupon is not valid: ${preview.reason}`);
      }
      sendSuccess(res, {
        code: preview.code,
        type: preview.type,
        discountPoisha: preview.discountPoisha,
        eligibleSubtotalPoisha: preview.eligibleSubtotalPoisha,
        valid: true,
      });
    } catch (err) {
      next(err);
    }
  },
);

/** Admin coupon management (Phase 3 management surface; admin UI in Phase 7). */
export const adminCouponsRouter = Router();
adminCouponsRouter.use(authenticate, requireAuth, requireAdmin);

adminCouponsRouter.get("/", validate({ query: paginationSchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as { page: number; limit: number };
    const { items, total } = await service.listCoupons(q.page, q.limit, req.authUser!.id);
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

adminCouponsRouter.post("/", validate({ body: createCouponSchema }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.createCoupon(req.validated!.body as CreateCouponInput, req.authUser!.id), 201);
  } catch (err) {
    next(err);
  }
});

adminCouponsRouter.patch("/:id", validate({ body: updateCouponSchema }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.updateCoupon(String(req.params.id), req.validated!.body as UpdateCouponInput, req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminCouponsRouter.delete("/:id", async (req, res, next) => {
  try {
    await service.deleteCoupon(String(req.params.id), req.authUser!.id);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
