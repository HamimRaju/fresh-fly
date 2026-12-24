import { Router } from "express";
import { ApiError } from "../../common/api-error.js";
import { buildMeta, sendList, sendSuccess } from "../../common/envelope.js";
import { authenticate, requireAuth } from "../../middlewares/authenticate.js";
import {
  requireAdmin,
  requireAnyRole,
  requireCustomer,
  requireStoreManager,
} from "../../middlewares/authorize.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { validate } from "../../middlewares/validate.js";
import { answerSupportQuestion } from "../ai/ai.service.js";
import type { AiAskInput } from "./support.validator.js";
import * as service from "./support.service.js";
import {
  aiAskSchema,
  createTicketSchema,
  ticketAdminUpdateSchema,
  ticketAssignmentSchema,
  ticketHistoryQuerySchema,
  ticketListQuerySchema,
  ticketParamsSchema,
  ticketReplySchema,
  ticketStatusSchema,
  type CreateTicketInput,
  type TicketAdminUpdate,
  type TicketHistoryQuery,
  type TicketListQuery,
} from "./support.validator.js";

export const supportRouter = Router();
supportRouter.use(authenticate, requireAuth);

export const aiRouter = Router();
aiRouter.use(authenticate, requireAuth);

const ticketCreateLimiter = createRateLimiter({
  label: "support-ticket-create",
  windowMs: 15 * 60_000,
  max: 5,
});
const ticketReplyLimiter = createRateLimiter({
  label: "support-ticket-reply",
  windowMs: 60_000,
  max: 20,
});
const ticketWriteLimiter = createRateLimiter({
  label: "support-ticket-write",
  windowMs: 60_000,
  max: 30,
});
const aiAskLimiter = createRateLimiter({
  label: "support-ai-ask",
  windowMs: 60_000,
  max: 30,
});

supportRouter.get("/tickets", validate({ query: ticketListQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated!.query as TicketListQuery;
    const { items, total } = await service.listTickets(req.authUser!.id, req.authUser!.role, query);
    sendList(res, items, buildMeta(query.page, query.limit, total));
  } catch (error) {
    next(error);
  }
});

supportRouter.post(
  "/tickets",
  requireCustomer,
  ticketCreateLimiter,
  validate({ body: createTicketSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await service.createTicket(req.authUser!.id, req.validated!.body as CreateTicketInput),
        201,
        "Support ticket created",
      );
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.get(
  "/tickets/:id/history",
  validate({ params: ticketParamsSchema, query: ticketHistoryQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.validated!.query as TicketHistoryQuery;
      const { items, total } = await service.listTicketHistory(
        req.authUser!.id,
        req.authUser!.role,
        String(req.params.id),
        query,
      );
      sendList(res, items, buildMeta(query.page, query.limit, total));
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.get("/tickets/:id", validate({ params: ticketParamsSchema }), async (req, res, next) => {
  try {
    sendSuccess(
      res,
      await service.getTicket(req.authUser!.id, req.authUser!.role, String(req.params.id)),
    );
  } catch (error) {
    next(error);
  }
});

supportRouter.post(
  "/tickets/:id/replies",
  requireAnyRole,
  ticketReplyLimiter,
  validate({ params: ticketParamsSchema, body: ticketReplySchema }),
  async (req, res, next) => {
    try {
      const body = req.validated!.body as { message: string };
      sendSuccess(
        res,
        await service.replyToTicket(
          req.authUser!.id,
          req.authUser!.role,
          String(req.params.id),
          body.message,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.patch(
  "/tickets/:id/status",
  requireAnyRole,
  ticketWriteLimiter,
  validate({ params: ticketParamsSchema, body: ticketStatusSchema }),
  async (req, res, next) => {
    try {
      const { status } = req.validated!.body as { status: string };
      if (req.authUser!.role === "customer") {
        throw ApiError.forbidden();
      }
      sendSuccess(
        res,
        await service.updateTicketStatus(
          req.authUser!.id,
          req.authUser!.role,
          String(req.params.id),
          status,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.patch(
  "/tickets/:id",
  requireAdmin,
  ticketWriteLimiter,
  validate({ params: ticketParamsSchema, body: ticketAdminUpdateSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await service.updateTicketAsAdmin(
          req.authUser!.id,
          String(req.params.id),
          req.validated!.body as TicketAdminUpdate,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.patch(
  "/tickets/:id/assignment",
  requireAdmin,
  ticketWriteLimiter,
  validate({ params: ticketParamsSchema, body: ticketAssignmentSchema }),
  async (req, res, next) => {
    try {
      const { assigneeId } = req.validated!.body as { assigneeId: string | null };
      sendSuccess(
        res,
        await service.assignTicket(req.authUser!.id, String(req.params.id), assigneeId),
      );
    } catch (error) {
      next(error);
    }
  },
);

supportRouter.post(
  "/tickets/:id/claim",
  requireStoreManager,
  ticketWriteLimiter,
  validate({ params: ticketParamsSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(res, await service.claimTicket(req.authUser!.id, String(req.params.id)));
    } catch (error) {
      next(error);
    }
  },
);

aiRouter.post(
  "/ask",
  requireCustomer,
  aiAskLimiter,
  validate({ body: aiAskSchema }),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await answerSupportQuestion(req.authUser!.id, req.validated!.body as AiAskInput),
      );
    } catch (error) {
      next(error);
    }
  },
);
