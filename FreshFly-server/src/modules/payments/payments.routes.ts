import { Router } from "express";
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
const statusLimiter = createRateLimiter({ label: "pay-status", windowMs: 60_000, max: 60 });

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

paymentsRouter.get(
  "/orders/:orderId/status",
  authenticate,
  requireAuth,
  requireCustomer,
  statusLimiter,
  async (req, res, next) => {
    try {
      sendSuccess(res, await service.getOwnPaymentStatus(req.authUser!.id, String(req.params.orderId)));
    } catch (err) {
      next(err);
    }
  },
);

paymentsRouter.get(
  "/orders/:orderId",
  authenticate,
  requireAuth,
  requireCustomer,
  statusLimiter,
  async (req, res, next) => {
    try {
      sendSuccess(res, await service.getOwnPaymentInfo(req.authUser!.id, String(req.params.orderId)));
    } catch (err) {
      next(err);
    }
  },
);

function providerCallback(kind?: "success" | "fail" | "cancel") {
  return async (
    req: import("express").Request,
    res: import("express").Response,
    next: import("express").NextFunction,
  ) => {
    const payload = toStringMap({ ...(req.query as Record<string, unknown>), ...req.body });
    try {
      const callbackResult = kind
        ? await service.processBrowserCallback(kind, payload, getSslCommerzClient())
        : { publicOrderNo: (await service.resolveReturnOrder(payload)).publicOrderNo };
      const target = new URL("/order-confirmation", service.clientOrigin());
      if (callbackResult.publicOrderNo) target.searchParams.set("orderId", callbackResult.publicOrderNo);
      // The query marker only asks the UI to refresh. It is never treated as
      // evidence of success; the page reads owner-scoped server payment state.
      target.searchParams.set("paymentReturn", "1");
      res.redirect(302, target.toString());
    } catch (err) {
      // Provider browser returns are best-effort UX. If validation or the
      // gateway is unavailable, redirect to an owner-scoped pending status;
      // IPN and the status API remain the source of truth.
      try {
        const { publicOrderNo } = await service.resolveReturnOrder(payload);
        const target = new URL("/order-confirmation", service.clientOrigin());
        if (publicOrderNo) target.searchParams.set("orderId", publicOrderNo);
        target.searchParams.set("paymentReturn", "1");
        res.redirect(302, target.toString());
      } catch {
        next(err);
      }
    }
  };
}

paymentsRouter.get("/success", providerCallback("success"));
paymentsRouter.post("/success", validate({ body: gatewayPayloadSchema }), providerCallback("success"));
paymentsRouter.get("/fail", providerCallback("fail"));
paymentsRouter.post("/fail", validate({ body: gatewayPayloadSchema }), providerCallback("fail"));
paymentsRouter.get("/cancel", providerCallback("cancel"));
paymentsRouter.post("/cancel", validate({ body: gatewayPayloadSchema }), providerCallback("cancel"));

/** Legacy callback URL retained for read-only redirects during configuration transition. */
paymentsRouter.get("/return", providerCallback());
paymentsRouter.post("/return", validate({ body: gatewayPayloadSchema }), providerCallback());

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
