import { Router } from "express";
import { sendSuccess } from "../../common/envelope.js";
import { ApiError } from "../../common/api-error.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { authenticate, requireAuth, toAuthUser } from "../../middlewares/authenticate.js";
import { requireCustomer } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "./users.validator.js";
import { changeOwnPassword, getOwnUserRecord, toProfileDto, updateOwnProfile } from "./users.service.js";
import { addressesRouter } from "./addresses.routes.js";
import { getAccountOverview } from "./overview.service.js";

/**
 * `/api/v1/users` routes. Authentication endpoints themselves live under
 * `/api/auth/*` (Better Auth); this router uses the standard envelope.
 * Every route here acts on the session user only — no id in the path.
 */
export const usersRouter = Router();

usersRouter.use(authenticate, requireAuth);

/** Password changes: tighter per-IP tier than the general API limiter (credential-guessing surface). */
const passwordChangeLimiter = createRateLimiter({
  label: "account-password",
  windowMs: 15 * 60_000,
  max: 10,
});

/** GET /api/v1/users/me — own profile incl. read-only role/storeId echo. */
usersRouter.get("/me", (req, res) => {
  if (!req.authUser) throw ApiError.unauthenticated();
  sendSuccess(res, toProfileDto(req.authUser));
});

/** PATCH /api/v1/users/me — name/phone/image only; privileged/identity fields rejected by schema. */
usersRouter.patch(
  "/me",
  validate({ body: updateProfileSchema }),
  async (req, res, next) => {
    try {
      const input = req.validated?.body as UpdateProfileInput;
      await updateOwnProfile(req.headers, input);
      sendSuccess(res, toProfileDto(toAuthUser(await getOwnUserRecord(req.authUser!.id))));
    } catch (err) {
      next(err);
    }
  },
);

/** POST /api/v1/users/me/password — Better Auth performs verification/hashing; other sessions revoked. */
usersRouter.post(
  "/me/password",
  passwordChangeLimiter,
  validate({ body: changePasswordSchema }),
  async (req, res, next) => {
    try {
      const input = req.validated?.body as ChangePasswordInput;
      const setCookies = await changeOwnPassword(req.headers, input);
      for (const cookie of setCookies) res.append("set-cookie", cookie);
      sendSuccess(res, { passwordChanged: true, otherSessionsRevoked: true }, 200, "Password updated");
    } catch (err) {
      next(err);
    }
  },
);

/** GET /api/v1/users/me/overview — customer dashboard aggregates (counts/totals only). */
usersRouter.get("/me/overview", requireCustomer, async (req, res, next) => {
  try {
    sendSuccess(res, await getAccountOverview(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

usersRouter.use("/me/addresses", addressesRouter);
