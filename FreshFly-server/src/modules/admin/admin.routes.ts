import { Router } from "express";
import { z } from "zod";
import { buildMeta, sendList, sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import { requireAdmin } from "../../middlewares/authorize.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { validate } from "../../middlewares/validate.js";
import * as service from "./admin.service.js";
import {
  adminAuditQuerySchema,
  adminDeliveryConfigSchema,
  adminOrderListSchema,
  adminOrderStatusSchema,
  adminPaymentListSchema,
  adminReportQuerySchema,
  adminReviewListSchema,
  adminUserListSchema,
  adminUserUpdateSchema,
} from "./admin.validator.js";
import type { AdminUserUpdateInput } from "./admin.validator.js";
import type { DeliverySettings } from "../delivery/delivery-config.service.js";

const idParams = z.object({ id: z.string().trim().min(1).max(64) }).strict();
const reportParams = z
  .object({ kind: z.enum(["sales", "revenue", "orders", "users", "stores", "products"]) })
  .strict();

export const adminRouter = Router();
adminRouter.use(authenticate, requireAuth, requireAdmin);

const adminWriteLimiter = createRateLimiter({
  label: "admin-sensitive-write",
  windowMs: 60_000,
  max: 60,
});

adminRouter.get("/dashboard", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getDashboard(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/testing-data", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getTestingDataSummary(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/users", validate({ query: adminUserListSchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as {
      q?: string;
      role?: "customer" | "store_manager" | "admin";
      status?: "active" | "suspended";
      page: number;
      limit: number;
    };
    const { items, total } = await service.listUsers(query, req.authUser!.id);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/users/:id", validate({ params: idParams }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.getUser(String(req.params.id), req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  "/users/:id",
  adminWriteLimiter,
  validate({ params: idParams, body: adminUserUpdateSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await service.updateUser(
          String(req.params.id),
          req.authUser!.id,
          req.validated!.body as AdminUserUpdateInput,
        ),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/orders", validate({ query: adminOrderListSchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as {
      q?: string;
      status?: string;
      paymentStatus?: string;
      paymentMethod?: string;
      from?: string;
      to?: string;
      page: number;
      limit: number;
    };
    const { items, total } = await service.listOrders(query, req.authUser!.id);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/orders/:id", validate({ params: idParams }), async (req, res, next) => {
  try {
    sendSuccess(res, await service.getOrder(String(req.params.id), req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  "/orders/:id/status",
  adminWriteLimiter,
  validate({ params: idParams, body: adminOrderStatusSchema }),
  async (req, res, next) => {
    try {
      const { status } = req.validated!.body as {
        status: "pending_payment" | "confirmed" | "processing" | "out_for_delivery" | "delivered" | "cancelled";
      };
      sendSuccess(res, await service.transitionOrder(String(req.params.id), status, req.authUser!.id));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/payments", validate({ query: adminPaymentListSchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as {
      q?: string;
      status?: string;
      from?: string;
      to?: string;
      page: number;
      limit: number;
    };
    const { items, total } = await service.listPayments(query, req.authUser!.id);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/reviews", validate({ query: adminReviewListSchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as {
      productId?: string;
      userId?: string;
      minRating?: number;
      maxRating?: number;
      page: number;
      limit: number;
    };
    const { items, total } = await service.listAdminReviews(query, req.authUser!.id);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete(
  "/reviews/:id",
  adminWriteLimiter,
  validate({ params: idParams }),
  async (req, res, next) => {
    try {
      await service.adminDeleteReview(String(req.params.id), req.authUser!.id);
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/delivery-config", async (req, res, next) => {
  try {
    sendSuccess(res, await service.getAdminDeliverySettings(req.authUser!.id));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  "/delivery-config",
  adminWriteLimiter,
  validate({ body: adminDeliveryConfigSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await service.setAdminDeliverySettings(
          req.authUser!.id,
          req.validated!.body as Partial<DeliverySettings>,
        ),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  "/reports/:kind",
  validate({ params: reportParams, query: adminReportQuerySchema }),
  async (req, res, next) => {
    try {
      const { kind } = req.validated!.params as {
        kind: "sales" | "revenue" | "orders" | "users" | "stores" | "products";
      };
      const { from, to } = req.validated!.query as { from: string; to: string };
      sendSuccess(res, await service.getReport(kind, from, to, req.authUser!.id));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get("/audit-logs", validate({ query: adminAuditQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as {
      actorId?: string;
      action?: string;
      targetType?: string;
      targetId?: string;
      from?: string;
      to?: string;
      page: number;
      limit: number;
    };
    const { items, total } = await service.listAuditLogs(query, req.authUser!.id);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (err) {
    next(err);
  }
});
