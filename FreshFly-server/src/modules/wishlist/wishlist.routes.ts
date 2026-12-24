import { Router } from "express";
import { sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import * as service from "./wishlist.service.js";

/** Customer wishlist (Phase 3): user-scoped, idempotent add/remove, stock-out items retained. */
export const wishlistRouter = Router();
wishlistRouter.use(authenticate, requireAuth, requireCustomer);

wishlistRouter.get("/", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getWishlist(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

wishlistRouter.post("/:productId", async (req, res, next) => {
  try {
    sendSuccess(res, await service.addToWishlist(req.authUser!.id, String(req.params.productId)), 201);
  } catch (err) {
    next(err);
  }
});

wishlistRouter.delete("/:productId", async (req, res, next) => {
  try {
    sendSuccess(res, await service.removeFromWishlist(req.authUser!.id, String(req.params.productId)));
  } catch (err) {
    next(err);
  }
});
