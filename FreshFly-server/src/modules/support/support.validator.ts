import { z } from "zod";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
} from "./support.model.js";

const objectId = z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid id");
const orderSelector = z.string().trim().min(1).max(64);
function stripControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return !(code <= 31 || (code >= 127 && code <= 159));
    })
    .join("");
}

const plainText = (max: number, min = 1) =>
  z
    .string()
    .transform((value) =>
      stripControlCharacters(value)
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .pipe(z.string().min(min).max(max));

export const createTicketSchema = z
  .object({
    subject: plainText(120, 3),
    category: z.enum(SUPPORT_CATEGORIES),
    message: plainText(4000),
    orderId: orderSelector.optional(),
    productId: objectId.optional(),
  })
  .strict()
  .refine((value) => value.orderId !== undefined || value.productId === undefined, {
    message: "A product may be attached only through an owned order",
  });

export const ticketListQuerySchema = z
  .object({
    status: z.enum(SUPPORT_STATUSES).optional(),
    category: z.enum(SUPPORT_CATEGORIES).optional(),
    priority: z.enum(SUPPORT_PRIORITIES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const ticketParamsSchema = z
  .object({ id: objectId })
  .strict();

export const ticketHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const ticketReplySchema = z
  .object({ message: plainText(4000) })
  .strict();

export const ticketStatusSchema = z
  .object({ status: z.enum(SUPPORT_STATUSES) })
  .strict();

export const ticketAdminUpdateSchema = z
  .object({
    status: z.enum(SUPPORT_STATUSES).optional(),
    priority: z.enum(SUPPORT_PRIORITIES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one support field is required",
  });

export const ticketAssignmentSchema = z
  .object({ assigneeId: objectId.nullable() })
  .strict();

const aiMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: plainText(2000),
  })
  .strict();

export const aiAskSchema = z
  .object({
    messages: z.array(aiMessageSchema).min(1).max(8),
    orderId: orderSelector.optional(),
  })
  .strict()
  .refine((value) => value.messages.at(-1)?.role === "user", {
    message: "The last message must be from the customer",
  })
  .refine((value) => value.messages.reduce((total, message) => total + message.content.length, 0) <= 6000, {
    message: "Conversation is too long",
  });

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>;
export type TicketHistoryQuery = z.infer<typeof ticketHistoryQuerySchema>;
export type TicketAdminUpdate = z.infer<typeof ticketAdminUpdateSchema>;
export type AiAskInput = z.infer<typeof aiAskSchema>;
