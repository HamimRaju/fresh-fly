import { Router } from "express";
import { buildMeta, sendList, sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { checkoutSchema, orderListQuerySchema, type CheckoutInput } from "./orders.validator.js";
import * as service from "./orders.service.js";

/**
 * Customer orders (Phase 4): checkout, own list/detail, cancel.
 * Identity/ownership come only from the session; prices/totals/status are
 * always server-computed.
 */
export const ordersRouter = Router();
ordersRouter.use(authenticate, requireAuth, requireCustomer);

ordersRouter.post("/", validate({ body: checkoutSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as CheckoutInput;
    const { order, duplicate } = await service.createOrder(req.authUser!.id, body);
    sendSuccess(res, order, duplicate ? 200 : 201, duplicate ? "Order already placed" : "Order placed");
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/", validate({ query: orderListQuerySchema }), async (req, res, next) => {
  try {
    const q = req.validated!.query as { status?: service.OrderDto["status"]; page: number; limit: number };
    const { items, total } = await service.listOwnOrders(req.authUser!.id, {
      status: q.status,
      page: q.page,
      limit: q.limit,
    });
    sendList(res, items, buildMeta(q.page, q.limit, total));
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/:id", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getOwnOrder(req.authUser!.id, String(req.params.id)));
  } catch (err) {
    next(err);
  }
});

ordersRouter.post("/:id/cancel", async (req, res, next) => {
  try {
    sendSuccess(res, await service.cancelOwnOrder(req.authUser!.id, String(req.params.id)));
  } catch (err) {
    next(err);
  }
});

/** Reorder into the cart at current prices/stock; places nothing. */
ordersRouter.post("/:id/reorder", async (req, res, next) => {
  try {
    sendSuccess(res, await service.reorderOwn(req.authUser!.id, String(req.params.id)));
  } catch (err) {
    next(err);
  }
});
