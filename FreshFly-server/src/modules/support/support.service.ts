import { ObjectId } from "mongodb";
import { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { recordAdminAction } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";
import { getCounterModel } from "../orders/orders.model.js";
import { getOrderModel } from "../orders/orders.model.js";
import { getSupportTicketEventModel, getSupportTicketModel } from "./support.model.js";
import type {
  CreateTicketInput,
  TicketAdminUpdate,
  TicketHistoryQuery,
  TicketListQuery,
} from "./support.validator.js";
import { getSupportActor, normalizeStoredId, type SupportActor } from "./support.access.js";

type TicketLean = Record<string, any> & { _id: unknown };
type EventLean = Record<string, any> & { _id: unknown };

function idCandidates(id: string): Array<ObjectId | string> {
  return /^[a-f\d]{24}$/i.test(id) ? [new ObjectId(id), id] : [id];
}

function mongoId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

function toTicketDto(doc: TicketLean, role: SupportActor["role"]) {
  const staff = role !== "customer";
  return {
    id: String(doc._id),
    reference: doc.reference,
    subject: doc.subject,
    category: doc.category,
    priority: doc.priority,
    status: doc.status,
    ...(doc.orderRef ? { orderRef: doc.orderRef } : {}),
    ...(staff
      ? {
          storeId: doc.storeId ? String(doc.storeId) : null,
          assigneeId: doc.assigneeId ? String(doc.assigneeId) : null,
        }
      : {}),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    lastActivityAt: doc.lastActivityAt,
  };
}

function ticketScope(actor: SupportActor): Record<string, unknown> {
  if (actor.role === "admin") return {};
  if (actor.role === "customer") return { userId: { $in: idCandidates(actor.id) } };
  if (!actor.storeId) throw ApiError.forbidden("An assigned store is required for support access");
  return { storeId: new ObjectId(actor.storeId) };
}

async function findTicket(
  id: string,
  actor: SupportActor,
  session?: ClientSession,
  forWrite = false,
) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw ApiError.validation("Invalid ticket id");
  const Ticket = await getSupportTicketModel();
  const ticket = await Ticket.findOne({
    _id: new ObjectId(id),
    ...ticketScope(actor),
  })
    .session(session ?? null)
    .lean() as TicketLean | null;
  if (!ticket) throw ApiError.notFound("Support ticket not found");
  if (
    forWrite &&
    actor.role === "store_manager" &&
    ticket.assigneeId &&
    String(ticket.assigneeId) !== actor.id
  ) {
    throw ApiError.notFound("Support ticket not found");
  }
  return ticket;
}

async function resolveOwnedOrder(
  userId: string,
  orderSelector: string,
  session?: ClientSession,
) {
  const Order = await getOrderModel();
  const ownerIds = idCandidates(userId);
  const identifier = /^[a-f\d]{24}$/i.test(orderSelector)
    ? { _id: new ObjectId(orderSelector) }
    : { publicOrderNo: orderSelector.startsWith("#") ? orderSelector : `#${orderSelector}` };
  const order = await Order.findOne({
    ...identifier,
    userId: { $in: ownerIds },
    isTestData: { $ne: true },
  })
    .session(session ?? null)
    .select("_id publicOrderNo items.storeId items.productId fulfilmentGroups.storeId")
    .lean() as (TicketLean & { items?: Array<Record<string, unknown>>; fulfilmentGroups?: Array<Record<string, unknown>> }) | null;
  if (!order) throw ApiError.notFound("Order not found");
  return order;
}

async function createEvent(
  input: {
    ticketId: Types.ObjectId;
    actor: SupportActor;
    type: "created" | "reply" | "status_changed" | "priority_changed" | "assignment_changed";
    message?: string | null;
    fromValue?: string | null;
    toValue?: string | null;
  },
  session: ClientSession,
) {
  const Event = await getSupportTicketEventModel();
  await Event.create(
    [
      {
        ticketId: input.ticketId,
        actorId: new ObjectId(input.actor.id),
        actorRole: input.actor.role,
        type: input.type,
        message: input.message ?? null,
        fromValue: input.fromValue ?? null,
        toValue: input.toValue ?? null,
      },
    ],
    { session },
  );
}

function nextReference(seq: number): string {
  return `#SUP-${String(seq).padStart(6, "0")}`;
}

export async function createTicket(actorId: string, input: CreateTicketInput) {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReturnType<typeof toTicketDto> | null = null;
    await session.withTransaction(async () => {
      const actor = await getSupportActor(actorId, "customer", session);
      let relatedOrder: Awaited<ReturnType<typeof resolveOwnedOrder>> | null = null;
      let relatedStoreId: string | null = null;
      let relatedProductId: string | null = null;

      if (input.orderId) {
        relatedOrder = await resolveOwnedOrder(actorId, input.orderId, session);
        const orderItems = relatedOrder.items ?? [];
        if (input.productId) {
          const item = orderItems.find((line) => String(line.productId) === input.productId);
          if (!item) throw ApiError.validation("Product is not part of this order");
          relatedProductId = input.productId;
          relatedStoreId = normalizeStoredId(item.storeId);
        } else {
          const stores = [
            ...(relatedOrder.fulfilmentGroups ?? []).map((group) => normalizeStoredId(group.storeId)),
            ...orderItems.map((item) => normalizeStoredId(item.storeId)),
          ].filter((value): value is string => value !== null);
          const distinct = [...new Set(stores)];
          if (distinct.length === 1) relatedStoreId = distinct[0]!;
        }
      }

      const Counter = await getCounterModel();
      const counter = await Counter.findOneAndUpdate(
        { name: "support" },
        { $inc: { seq: 1 } },
        { upsert: true, new: true, session },
      ).lean();
      if (!counter) throw ApiError.internal("Could not allocate a support reference");
      const Ticket = await getSupportTicketModel();
      const ticket = new Ticket({
        reference: nextReference(counter.seq),
        userId: mongoId(actorId),
        storeId: relatedStoreId ? mongoId(relatedStoreId) : null,
        orderId: relatedOrder?._id,
        orderRef: relatedOrder?.publicOrderNo ?? null,
        productId: relatedProductId ? mongoId(relatedProductId) : null,
        subject: input.subject,
        category: input.category,
        priority: "normal",
        status: "open",
        lastActivityAt: new Date(),
      });
      await ticket.save({ session });
      const ticketId = ticket._id as Types.ObjectId;
      await createEvent({ ticketId, actor, type: "created" }, session);
      await createEvent({ ticketId, actor, type: "reply", message: input.message }, session);
      result = toTicketDto(ticket.toObject() as TicketLean, actor.role);
    });
    if (!result) throw ApiError.internal("Could not create support ticket");
    return result;
  } finally {
    await session.endSession();
  }
}

export async function listTickets(actorId: string, role: SupportActor["role"], query: TicketListQuery) {
  const actor = await getSupportActor(actorId, role);
  const Ticket = await getSupportTicketModel();
  const filter: Record<string, unknown> = ticketScope(actor);
  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Ticket.find(filter).sort({ lastActivityAt: -1, _id: -1 }).skip(skip).limit(query.limit).lean(),
    Ticket.countDocuments(filter),
  ]);
  return { items: (docs as TicketLean[]).map((doc) => toTicketDto(doc, actor.role)), total };
}

export async function getTicket(actorId: string, role: SupportActor["role"], id: string) {
  const actor = await getSupportActor(actorId, role);
  const ticket = await findTicket(id, actor);
  return toTicketDto(ticket, actor.role);
}

export async function listTicketHistory(
  actorId: string,
  role: SupportActor["role"],
  id: string,
  query: TicketHistoryQuery,
) {
  const actor = await getSupportActor(actorId, role);
  const ticket = await findTicket(id, actor);
  const Event = await getSupportTicketEventModel();
  const filter = { ticketId: new ObjectId(String(ticket._id)) };
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.limit).lean(),
    Event.countDocuments(filter),
  ]);
  return {
    items: (docs as EventLean[]).map((event) => ({
      id: String(event._id),
      type: event.type,
      actor: String(event.actorId) === actor.id ? "you" : event.actorRole === "customer" ? "customer" : "support",
      ...(event.message ? { message: event.message } : {}),
      ...(event.fromValue
        ? { from: event.type === "assignment_changed" && event.fromValue !== "unassigned" ? "assigned" : event.fromValue }
        : {}),
      ...(event.toValue
        ? { to: event.type === "assignment_changed" && event.toValue !== "unassigned" ? "assigned" : event.toValue }
        : {}),
      createdAt: event.createdAt,
    })),
    total,
  };
}

export async function replyToTicket(actorId: string, role: SupportActor["role"], id: string, message: string) {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReturnType<typeof toTicketDto> | null = null;
    await session.withTransaction(async () => {
      const actor = await getSupportActor(actorId, role, session);
      const ticket = await findTicket(id, actor, session, true);
      if (actor.role !== "customer" && ticket.status === "closed") {
        throw ApiError.conflict("Closed tickets must be reopened before staff can reply");
      }
      const reopened = actor.role === "customer" && (ticket.status === "closed" || ticket.status === "resolved");
      const newStatus = reopened ? "open" : ticket.status;
      const Ticket = await getSupportTicketModel();
      const updated = await Ticket.findOneAndUpdate(
        { _id: ticket._id, status: ticket.status },
        { $set: { status: newStatus, lastActivityAt: new Date() } },
        { new: true, session, runValidators: true },
      ).lean();
      if (!updated) throw ApiError.conflict("Ticket changed concurrently; please retry");
      const ticketId = new Types.ObjectId(String(ticket._id));
      await createEvent({ ticketId, actor, type: "reply", message }, session);
      if (reopened) {
        await createEvent(
          { ticketId, actor, type: "status_changed", fromValue: ticket.status, toValue: "open" },
          session,
        );
      }
      if (actor.role === "admin") {
        await recordAdminAction(
          actorId,
          { action: "support_ticket.replied", targetType: "support_ticket", targetId: ticket.reference },
          session,
        );
      }
      result = toTicketDto(updated as TicketLean, actor.role);
    });
    if (!result) throw ApiError.internal("Could not reply to support ticket");
    return result;
  } finally {
    await session.endSession();
  }
}

export function canTransitionTicket(
  from: string,
  to: string,
  actorRole: SupportActor["role"],
): boolean {
  if (from === to) return true;
  const transitions: Record<string, readonly string[]> = {
    open: ["pending", "resolved", "closed"],
    pending: ["open", "resolved", "closed"],
    resolved: ["open", "closed"],
    closed: ["open"],
  };
  if (!transitions[from]?.includes(to)) return false;
  return actorRole === "admin" || to !== "closed";
}

async function changeTicket(
  actorId: string,
  role: "admin" | "store_manager",
  id: string,
  update: { status?: string; priority?: string },
) {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReturnType<typeof toTicketDto> | null = null;
    await session.withTransaction(async () => {
      const actor = await getSupportActor(actorId, role, session);
      const ticket = await findTicket(id, actor, session, true);
      if (
        update.status &&
        !canTransitionTicket(ticket.status, update.status, actor.role)
      ) {
        throw ApiError.conflict("Invalid support ticket status transition");
      }
      const $set: Record<string, unknown> = { lastActivityAt: new Date() };
      if (update.status !== undefined) $set.status = update.status;
      if (update.priority !== undefined) $set.priority = update.priority;
      const updated = await (await getSupportTicketModel()).findByIdAndUpdate(
        ticket._id,
        { $set },
        { new: true, runValidators: true, session },
      ).lean();
      if (!updated) throw ApiError.notFound("Support ticket not found");
      const ticketId = new Types.ObjectId(String(ticket._id));
      if (update.status !== undefined && ticket.status !== update.status) {
        await createEvent(
          { ticketId, actor, type: "status_changed", fromValue: ticket.status, toValue: update.status },
          session,
        );
      }
      if (update.priority !== undefined && ticket.priority !== update.priority) {
        await createEvent(
          { ticketId, actor, type: "priority_changed", fromValue: ticket.priority, toValue: update.priority },
          session,
        );
      }
      if (actor.role === "admin") {
        await recordAdminAction(
          actorId,
          {
            action: "support_ticket.updated",
            targetType: "support_ticket",
            targetId: ticket.reference,
            details: {
              ...(update.status !== undefined ? { status: update.status } : {}),
              ...(update.priority !== undefined ? { priority: update.priority } : {}),
            },
          },
          session,
        );
      }
      result = toTicketDto(updated as TicketLean, actor.role);
    });
    if (!result) throw ApiError.internal("Could not update support ticket");
    return result;
  } finally {
    await session.endSession();
  }
}

export function updateTicketAsAdmin(actorId: string, id: string, input: TicketAdminUpdate) {
  return changeTicket(actorId, "admin", id, input);
}

export function updateTicketStatus(actorId: string, role: "admin" | "store_manager", id: string, status: string) {
  return changeTicket(actorId, role, id, { status });
}

export async function assignTicket(actorId: string, id: string, assigneeId: string | null) {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReturnType<typeof toTicketDto> | null = null;
    await session.withTransaction(async () => {
      const actor = await getSupportActor(actorId, "admin", session);
      const ticket = await findTicket(id, actor, session, true);
      let nextAssignee: Types.ObjectId | null = null;
      if (assigneeId) {
        if (!ticket.storeId) {
          throw ApiError.validation("Tickets without a store cannot be assigned to store managers");
        }
        const manager = await getSupportActor(assigneeId, "store_manager", session);
        if (manager.storeId !== String(ticket.storeId)) {
          throw ApiError.validation("Assignee must manage the ticket's store");
        }
        nextAssignee = mongoId(assigneeId);
      }
      const updated = await (await getSupportTicketModel()).findOneAndUpdate(
        { _id: ticket._id, assigneeId: ticket.assigneeId ?? null },
        { $set: { assigneeId: nextAssignee, lastActivityAt: new Date() } },
        { new: true, runValidators: true, session },
      ).lean();
      if (!updated) throw ApiError.conflict("Ticket assignment changed concurrently; please retry");
      const from = ticket.assigneeId ? String(ticket.assigneeId) : "unassigned";
      const to = nextAssignee ? String(nextAssignee) : "unassigned";
      if (from !== to) {
        await createEvent(
          { ticketId: new Types.ObjectId(String(ticket._id)), actor, type: "assignment_changed", fromValue: from, toValue: to },
          session,
        );
        await recordAdminAction(
          actorId,
          {
            action: "support_ticket.assigned",
            targetType: "support_ticket",
            targetId: ticket.reference,
            details: { assigned: Boolean(nextAssignee) },
          },
          session,
        );
      }
      result = toTicketDto(updated as TicketLean, actor.role);
    });
    if (!result) throw ApiError.internal("Could not assign support ticket");
    return result;
  } finally {
    await session.endSession();
  }
}

export async function claimTicket(actorId: string, id: string) {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: ReturnType<typeof toTicketDto> | null = null;
    await session.withTransaction(async () => {
      const actor = await getSupportActor(actorId, "store_manager", session);
      const ticket = await findTicket(id, actor, session, true);
      if (ticket.status === "closed") throw ApiError.conflict("Closed tickets cannot be claimed");
      if (ticket.assigneeId && String(ticket.assigneeId) !== actor.id) {
        throw ApiError.conflict("Ticket is assigned to another manager");
      }
      if (!ticket.assigneeId) {
        const updated = await (await getSupportTicketModel()).findOneAndUpdate(
          { _id: ticket._id, storeId: new ObjectId(actor.storeId!), assigneeId: null },
          { $set: { assigneeId: mongoId(actor.id), lastActivityAt: new Date() } },
          { new: true, runValidators: true, session },
        ).lean();
        if (!updated) throw ApiError.conflict("Ticket assignment changed concurrently; please retry");
        await createEvent(
          {
            ticketId: new Types.ObjectId(String(ticket._id)),
            actor,
            type: "assignment_changed",
            fromValue: "unassigned",
            toValue: actor.id,
          },
          session,
        );
        result = toTicketDto(updated as TicketLean, actor.role);
      } else {
        result = toTicketDto(ticket, actor.role);
      }
    });
    if (!result) throw ApiError.internal("Could not claim support ticket");
    return result;
  } finally {
    await session.endSession();
  }
}
