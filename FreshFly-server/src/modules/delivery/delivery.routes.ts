import { Router } from "express";
import { z } from "zod";
import { sendSuccess } from "../../common/envelope.js";
import { validate } from "../../middlewares/validate.js";
import { checkCoverage } from "./delivery.service.js";

const coverageQuerySchema = z.object({
  address: z.string().trim().min(1).max(300),
});

/** GET /api/v1/delivery/coverage?address=… — public. */
export const deliveryRouter = Router();
deliveryRouter.get("/coverage", validate({ query: coverageQuerySchema }), async (req, res, next) => {
  try {
    const { address } = req.validated!.query as { address: string };
    sendSuccess(res, await checkCoverage(address));
  } catch (err) {
    next(err);
  }
});
