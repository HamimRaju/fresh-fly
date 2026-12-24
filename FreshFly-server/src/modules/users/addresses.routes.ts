import { Router } from "express";
import { sendSuccess } from "../../common/envelope.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  addressIdParamsSchema,
  createAddressSchema,
  updateAddressSchema,
  type CreateAddressInput,
  type UpdateAddressInput,
} from "./addresses.validator.js";
import * as service from "./addresses.service.js";

/**
 * Customer address book at `/api/v1/users/me/addresses` (mounted by the users
 * router, which already enforces authentication). Customer-only: staff accounts
 * have no delivery address book.
 */
export const addressesRouter = Router();
addressesRouter.use(requireCustomer);

addressesRouter.get("/", async (req, res, next) => {
  try {
    sendSuccess(res, await service.listAddresses(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

addressesRouter.post("/", validate({ body: createAddressSchema }), async (req, res, next) => {
  try {
    const body = req.validated!.body as CreateAddressInput;
    sendSuccess(res, await service.createAddress(req.authUser!.id, body), 201);
  } catch (err) {
    next(err);
  }
});

addressesRouter.patch(
  "/:id",
  validate({ params: addressIdParamsSchema, body: updateAddressSchema }),
  async (req, res, next) => {
    try {
      const body = req.validated!.body as UpdateAddressInput;
      sendSuccess(res, await service.updateAddress(req.authUser!.id, String(req.params.id), body));
    } catch (err) {
      next(err);
    }
  },
);

addressesRouter.delete("/:id", validate({ params: addressIdParamsSchema }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.deleteAddress(req.authUser!.id, String(req.params.id)));
  } catch (err) {
    next(err);
  }
});

addressesRouter.post("/:id/default", validate({ params: addressIdParamsSchema }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.setDefaultAddress(req.authUser!.id, String(req.params.id)));
  } catch (err) {
    next(err);
  }
});
