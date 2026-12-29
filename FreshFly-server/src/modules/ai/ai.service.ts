import { ObjectId } from "mongodb";
import { Types } from "mongoose";
import { z } from "zod";
import { ApiError } from "../../common/api-error.js";
import { createConfiguredGeminiClient, type GeminiSelectionClient, type GeminiSelectionContext } from "../../integrations/gemini/client.js";
import { logger } from "../../utils/logger.js";
import { getDeliverySettings } from "../delivery/delivery-config.service.js";
import { getOrderModel } from "../orders/orders.model.js";
import { getProductModel, availableQty } from "../products/products.model.js";
import { getStoreModel } from "../stores/stores.model.js";
import { getSupportActor } from "../support/support.access.js";
import { getAiUsageModel } from "./ai-usage.model.js";
import type { AiAskInput } from "../support/support.validator.js";

export const AI_DAILY_REQUEST_LIMIT = 10;

const selectionSchema = z
  .object({
    intent: z.enum(["catalogue", "delivery", "order", "policy", "uncertain"]),
    productRefs: z.array(z.string().regex(/^P[1-5]$/)).max(5),
    useOrder: z.boolean(),
  })
  .strict();

const FALLBACK_ANSWER = {
  answer:
    "I can’t verify that from Fresh Fly’s available support information. Please create a support ticket so a person can help.",
  escalated: true,
  nextStep: "create_support_ticket",
} as const;

const VERIFIED_POLICY_FACTS = [
  "Catalogue prices and availability are rechecked by the server at checkout.",
  "An online payment is confirmed only after server-side SSLCommerz verification; a browser return is not proof of payment.",
  "Order changes, refunds, payment disputes, and account-security requests must be handled by human support. The assistant cannot perform these actions.",
];

const PII_REDACTIONS: Array<[RegExp, string]> = [
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]"],
  [/\b(?:\+?88)?01[3-9](?:[\s-]?\d){8}\b/g, "[phone removed]"],
  [/\b(?:password|passcode|otp|verification code)\s*[:=]?\s*\S+/gi, "[credential removed]"],
  [/\b(?:\d[ -]*?){13,19}\b/g, "[payment number removed]"],
];

let testClient: GeminiSelectionClient | null | undefined;

function removeControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return !(code <= 31 || (code >= 127 && code <= 159));
    })
    .join("");
}

export function setGeminiClientForTests(client: GeminiSelectionClient | null | undefined): void {
  if (process.env.NODE_ENV !== "test") throw new Error("Gemini client overrides are test-only");
  testClient = client;
}

export function sanitizeAiQuestion(value: string): string {
  let result = removeControlCharacters(value).trim();
  for (const [pattern, replacement] of PII_REDACTIONS) result = result.replace(pattern, replacement);
  return result.slice(0, 1200);
}

export function isSensitiveSupportRequest(question: string): boolean {
  return /\b(refund|chargeback|dispute|(?:cancel(?:ling)?|change|edit|modify|update)\s+(?:(?:my|the|an?)\s+)?order|(?:change|update|edit)\s+(?:(?:the|my)\s+)?delivery|(?:change|update|edit)\s+(?:(?:my|the)\s+)?(?:delivery\s+)?address|password|passcode|otp|verification code|hacked|compromised|account security|account deletion|delete\s+(?:my\s+)?account|change\s+(?:my\s+)?email|change\s+(?:my\s+)?phone|login problem|login issue|sign[ -]?in problem|sign[ -]?in issue|(?:can['’]?t|cannot|unable to)\s+(?:log|sign)\s+in|payment\s+(?:failed|problem|issue|error|dispute)|transaction\s+(?:failed|problem|issue|error)|card charged|charged\s+(?:twice|again|incorrectly)|(?:unauthori[sz]ed|unknown|unexpected)\s+(?:payment|charge|transaction))\b/i.test(
    question,
  );
}

export function nextDailyQuotaCount(current: number, limit = AI_DAILY_REQUEST_LIMIT): number | null {
  if (!Number.isInteger(current) || current < 0 || !Number.isInteger(limit) || limit < 1) return null;
  return current >= limit ? null : current + 1;
}

function utcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

async function consumeDailyQuota(userId: string): Promise<void> {
  const Usage = await getAiUsageModel();
  const userObjectId = new Types.ObjectId(userId);
  const dayKey = utcDayKey();
  try {
    await Usage.updateOne(
      { userId: userObjectId, dayKey },
      { $setOnInsert: { requests: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
    // Another first request inserted the unique user/day row concurrently.
  }
  const updated = await Usage.findOneAndUpdate(
    { userId: userObjectId, dayKey, requests: { $lt: AI_DAILY_REQUEST_LIMIT } },
    { $inc: { requests: 1 } },
    { new: true },
  ).lean();
  if (!updated) throw ApiError.rateLimited("Daily assistant limit reached; please use human support");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SEARCH_STOP_WORDS = new Set([
  "the", "and", "for", "with", "what", "which", "where", "when", "from",
  "does", "can", "you", "please", "want", "need", "have", "show", "find",
  "fresh", "fly", "product", "products", "price", "available", "delivery",
  "deliver", "shipping", "coverage", "fee", "fees", "express", "standard",
  "area", "areas", "configured",
]);

function catalogueTerms(question: string): string[] {
  return [...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])]
    .filter((term) => !SEARCH_STOP_WORDS.has(term))
    .slice(0, 5);
}

function cleanLabel(value: unknown, maxLength: number): string {
  return removeControlCharacters(String(value ?? ""))
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

async function getCatalogueCandidates(question: string) {
  const terms = catalogueTerms(question);
  if (!terms.length) return [];
  const Product = await getProductModel();
  const pattern = terms.map(escapeRegex).join("|");
  const docs = await Product.find({
    status: "active",
    isTestData: { $ne: true },
    $or: [{ name: { $regex: pattern, $options: "i" } }],
  })
    .select("name unit pricePoisha stockQty reservedQty storeId")
    .sort({ name: 1 })
    .limit(5)
    .lean();
  if (!docs.length) return [];
  const Store = await getStoreModel();
  const storeIds = [...new Set(docs.map((doc) => String(doc.storeId)))];
  const stores = await Store.find({ _id: { $in: storeIds }, status: "verified" })
    .select("name")
    .lean();
  const storeNames = new Map(stores.map((store) => [String(store._id), cleanLabel(store.name, 100)]));
  return docs
    .filter((doc) => storeNames.has(String(doc.storeId)))
    .map((doc, index) => ({
      ref: `P${index + 1}`,
      name: cleanLabel(doc.name, 120),
      unit: cleanLabel(doc.unit, 40),
      pricePoisha: doc.pricePoisha,
      availableQty: availableQty(doc),
      storeName: storeNames.get(String(doc.storeId)) ?? "",
    }));
}

function orderSelector(selector: string) {
  if (/^[a-f\d]{24}$/i.test(selector)) return { _id: new ObjectId(selector) };
  return { publicOrderNo: selector.startsWith("#") ? selector : `#${selector}` };
}

async function getOwnedOrderContext(userId: string, selector: string) {
  const Order = await getOrderModel();
  const owners: Array<ObjectId | string> = /^[a-f\d]{24}$/i.test(userId)
    ? [new ObjectId(userId), userId]
    : [userId];
  const order = await Order.findOne({
    ...orderSelector(selector),
    userId: { $in: owners },
    isTestData: { $ne: true },
  })
    .select("publicOrderNo status paymentStatus paymentMethod deliveryMethod fulfilmentGroups.status")
    .lean();
  if (!order) throw ApiError.notFound("Order not found");
  return {
    reference: order.publicOrderNo,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    deliveryMethod: order.deliveryMethod,
    fulfilmentStatuses: (order.fulfilmentGroups ?? []).map((group) => group.status),
  };
}

function asksAboutDelivery(question: string): boolean {
  return /\b(delivery|deliver|shipping|coverage|delivery fee|express|standard delivery|delivery area)\b/i.test(question);
}

function formatPoisha(value: number | null): string {
  return value === null ? "not configured" : `${value} poisha`;
}

function buildAnswer(
  selection: z.infer<typeof selectionSchema>,
  context: GeminiSelectionContext,
  productCandidates: GeminiSelectionContext["products"],
) {
  if (selection.intent === "catalogue") {
    const allowed = new Map(productCandidates.map((product) => [product.ref, product]));
    const products = [...new Set(selection.productRefs)]
      .map((ref) => allowed.get(ref))
      .filter((product): product is NonNullable<typeof product> => Boolean(product));
    if (!products.length) return FALLBACK_ANSWER;
    return {
      answer: "These are active catalogue matches. Prices and availability are checked again at checkout.",
      escalated: false,
      products: products.map(({ ref: _ref, ...product }) => product),
    };
  }
  if (selection.intent === "delivery" && context.delivery) {
    const { standardFeePoisha, expressFeePoisha, coverageAreas } = context.delivery;
    return {
      answer: `Configured delivery fees: standard ${formatPoisha(standardFeePoisha)}, express ${formatPoisha(expressFeePoisha)}. ${
        coverageAreas.length ? `Configured areas: ${coverageAreas.join(", ")}.` : "No coverage areas are configured; please ask human support to confirm availability."
      }`,
      escalated: coverageAreas.length === 0,
      delivery: context.delivery,
      ...(coverageAreas.length ? {} : { nextStep: "create_support_ticket" as const }),
    };
  }
  if (selection.intent === "order" && selection.useOrder && context.order) {
    const order = context.order;
    return {
      answer: `${order.reference} is ${order.status}; payment is ${order.paymentStatus}. The assistant can’t change order or payment details.`,
      escalated: false,
      order,
    };
  }
  if (selection.intent === "policy") {
    return {
      answer: "Fresh Fly rechecks catalogue prices and availability at checkout. Online payment is confirmed only after server-side gateway verification. For order changes, refunds, payment disputes, or account-security requests, please contact human support.",
      escalated: false,
    };
  }
  return FALLBACK_ANSWER;
}

function parseSelection(
  value: unknown,
  allowedRefs: Set<string>,
): z.infer<typeof selectionSchema> | null {
  const parsed = selectionSchema.safeParse(value);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    productRefs: parsed.data.productRefs.filter((ref) => allowedRefs.has(ref)),
  };
}

export function renderGroundedSelection(value: unknown, context: GeminiSelectionContext) {
  const selection = parseSelection(value, new Set(context.products.map((product) => product.ref)));
  if (!selection) return FALLBACK_ANSWER;
  return buildAnswer(selection, context, context.products);
}

export async function answerSupportQuestion(userId: string, input: AiAskInput) {
  await getSupportActor(userId, "customer");
  const question = sanitizeAiQuestion(input.messages.at(-1)!.content);
  if (isSensitiveSupportRequest(question)) return FALLBACK_ANSWER;

  const client =
    testClient !== undefined
      ? testClient
      : createConfiguredGeminiClient();
  if (!client) return FALLBACK_ANSWER;

  try {
    const productCandidates = await getCatalogueCandidates(question);
    const context: GeminiSelectionContext = {
      question,
      products: productCandidates,
      policyFacts: VERIFIED_POLICY_FACTS,
    };
    if (asksAboutDelivery(question)) context.delivery = await getDeliverySettings();
    if (input.orderId) context.order = await getOwnedOrderContext(userId, input.orderId);
    await consumeDailyQuota(userId);
    const selectionRaw = await client.select(context);
    const answer = renderGroundedSelection(selectionRaw, context);
    if (answer === FALLBACK_ANSWER) {
      logger.warn("Gemini support selection rejected", { reason: "invalid_selection" });
    }
    return answer;
  } catch (error) {
    if (error instanceof ApiError && error.code === "RATE_LIMITED") throw error;
    if (error instanceof ApiError && error.code === "NOT_FOUND") throw error;
    const code =
      error && typeof error === "object" && "providerCode" in error
        ? String(error.providerCode)
        : error instanceof ApiError
          ? error.code
          : "unavailable";
    logger.warn("Gemini support request fell back", { provider: "gemini", code });
    return FALLBACK_ANSWER;
  }
}

export { FALLBACK_ANSWER as SUPPORT_AI_FALLBACK, VERIFIED_POLICY_FACTS };
