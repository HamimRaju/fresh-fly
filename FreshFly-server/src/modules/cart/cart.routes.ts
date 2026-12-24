import { Router } from "express";
import { sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  addCartItemSchema,
  applyCouponSchema,
  mergeCartSchema,
  updateCartItemSchema,
  type AddCartItemInput,
  type MergeCartInput,
} from "./cart.validator.js";
import * as service from "./cart.service.js";

/**
 * Customer cart (Phase 3). Every route is customer-only and scoped to the
 * session user. Item identity in the URL is `productId` (API_SPEC §6).
 */
export const cartRouter = Router();
cartRouter.use(authenticate, requireAuth, requireCustomer);

cartRouter.get("/", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getCartDto(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

cartRouter.post("/items", validate({ body: addCartItemSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as AddCartItemInput;
    sendSuccess(res, await service.addItem(req.authUser!.id, body.productId, body.quantity), 201);
  } catch (err) {
    next(err);
  }
});

cartRouter.patch("/items/:productId", validate({ body: updateCartItemSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as { quantity: number };
    sendSuccess(res, await service.updateItemQuantity(req.authUser!.id, String(req.params.productId), body.quantity));
  } catch (err) {
    next(err);
  }
});

cartRouter.delete("/items/:productId", async (req, res, next) => {
  try {
    sendSuccess(res, await service.removeItem(req.authUser!.id, String(req.params.productId)));
  } catch (err) {
    next(err);
  }
});

cartRouter.delete("/", async (req, res, next) => {
  try {
    sendSuccess(res, await service.clearCart(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

cartRouter.post("/coupon", validate({ body: applyCouponSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as { code: string };
    sendSuccess(res, await service.applyCoupon(req.authUser!.id, body.code));
  } catch (err) {
    next(err);
  }
});

cartRouter.delete("/coupon", async (req, res, next) => {
  try {
    sendSuccess(res, await service.removeCoupon(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

cartRouter.post("/merge", validate({ body: mergeCartSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as MergeCartInput;
    sendSuccess(res, await service.mergeGuestCart(req.authUser!.id, body.items));
  } catch (err) {
    next(err);
  }
});
