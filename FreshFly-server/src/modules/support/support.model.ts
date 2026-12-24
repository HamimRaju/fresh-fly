import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const SUPPORT_CATEGORIES = [
  "order",
  "delivery",
  "payment",
  "product",
  "account",
  "other",
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = ["open", "pending", "resolved", "closed"] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const supportTicketSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, default: null, index: true },
    orderId: { type: Schema.Types.ObjectId, default: null, index: true },
    orderRef: { type: String, default: null, maxlength: 64 },
    productId: { type: Schema.Types.ObjectId, default: null },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: SUPPORT_CATEGORIES, required: true, index: true },
    priority: { type: String, enum: SUPPORT_PRIORITIES, required: true, default: "normal", index: true },
    status: { type: String, enum: SUPPORT_STATUSES, required: true, default: "open", index: true },
    assigneeId: { type: Schema.Types.ObjectId, default: null, index: true },
    lastActivityAt: { type: Date, required: true, default: Date.now, index: true },
  },
  { timestamps: true, collection: "supporttickets", strict: true },
);

supportTicketSchema.index({ userId: 1, lastActivityAt: -1 });
supportTicketSchema.index({ storeId: 1, status: 1, lastActivityAt: -1 });
supportTicketSchema.index({ assigneeId: 1, status: 1, lastActivityAt: -1 });

export const SUPPORT_EVENT_TYPES = [
  "created",
  "reply",
  "status_changed",
  "priority_changed",
  "assignment_changed",
] as const;

export const supportTicketEventSchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, required: true },
    actorRole: { type: String, enum: ["customer", "store_manager", "admin"], required: true },
    type: { type: String, enum: SUPPORT_EVENT_TYPES, required: true, index: true },
    message: { type: String, default: null, maxlength: 4000 },
    fromValue: { type: String, default: null, maxlength: 32 },
    toValue: { type: String, default: null, maxlength: 32 },
    createdAt: { type: Date, required: true, default: Date.now, index: true },
  },
  { timestamps: false, collection: "supportticket_events", strict: true },
);

supportTicketEventSchema.index({ ticketId: 1, createdAt: -1, _id: -1 });

export type SupportTicketDoc = InferSchemaType<typeof supportTicketSchema>;
export type SupportTicketEventDoc = InferSchemaType<typeof supportTicketEventSchema>;

export function getSupportTicketModel() {
  return getModel<SupportTicketDoc>("SupportTicket", (conn) =>
    conn.model<SupportTicketDoc>("SupportTicket", supportTicketSchema),
  );
}

export function getSupportTicketEventModel() {
  return getModel<SupportTicketEventDoc>("SupportTicketEvent", (conn) =>
    conn.model<SupportTicketEventDoc>("SupportTicketEvent", supportTicketEventSchema),
  );
}
