import { Router } from "express";
import { env } from "../../config/env.js";
import { sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { getSslCommerzClient } from "../../integrations/sslcommerz/client.js";
import { gatewayPayloadSchema, initiatePaymentSchema, type InitiatePaymentInput } from "./payments.validator.js";
import * as service from "./payments.service.js";
import { logger } from "../../utils/logger.js";

/**
 * Payments (Phase 4):
 * - `POST /initiate` + `POST /retry/:orderId` — customer, own unpaid SSL
 *   order; amount/tran are server-derived, never client-supplied.
 * - `GET|POST /return` — gateway browser landing: READ-ONLY redirect to the
 *   confirmation page (status is fetched from the order; never from params).
 * - `POST /ipn` — authoritative server-to-server notification.
 * Gateway payloads arrive form-urlencoded (express.urlencoded mounted in app.ts).
 */
export const paymentsRouter = Router();

const initiateLimiter = createRateLimiter({ label: "pay-initiate", windowMs: 60_000, max: 30 });

function toStringMap(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (input && typeof input === "object") {
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = Array.isArray(v) ? String(v[0] ?? "") : String(v ?? "");
    }
  }
  return out;
}

async function initiateHandler(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  try {
    const orderId = (req.validated?.body as InitiatePaymentInput | undefined)?.orderId ?? String(req.params.orderId ?? "");
    const result = await service.initiatePayment(req.authUser!.id, orderId, getSslCommerzClient(), {
      name: req.authUser!.name,
      email: req.authUser!.email,
    });
    sendSuccess(res, { gatewayUrl: result.gatewayUrl, tranId: result.tranId, orderId: result.orderId, publicOrderNo: result.publicOrderNo, amountPoisha: result.amountPoisha }, 201);
  } catch (err) {
    next(err);
  }
}

paymentsRouter.post(
  "/initiate",
  authenticate,
  requireAuth,
  requireCustomer,
  initiateLimiter,
  validate({ body: initiatePaymentSchema }),
  initiateHandler,
);

paymentsRouter.post(
  "/retry/:orderId",
  authenticate,
  requireAuth,
  requireCustomer,
  initiateLimiter,
  initiateHandler,
);

function returnHandler(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  void (async () => {
    try {
      const payload = toStringMap({ ...(req.query as Record<string, unknown>), ...req.body });
      const { publicOrderNo } = await service.resolveReturnOrder(payload);
      const target = new URL("/order-confirmation", env.CLIENT_URL);
      if (publicOrderNo) target.searchParams.set("orderId", publicOrderNo);
      res.redirect(302, target.toString());
    } catch (err) {
      next(err);
    }
  })();
}

paymentsRouter.get("/return", returnHandler);
paymentsRouter.post("/return", validate({ body: gatewayPayloadSchema }), returnHandler);

paymentsRouter.post("/ipn", validate({ body: gatewayPayloadSchema }), async (req, res, next) => {
  try {
    const payload = toStringMap(req.body);
    const result = await service.processIpn(payload, getSslCommerzClient());
    logger.info("sslcommerz ipn processed", { outcome: result.outcome, tranId: result.tranId });
    sendSuccess(res, { outcome: result.outcome, tranId: result.tranId });
  } catch (err) {
    next(err);
  }
});
