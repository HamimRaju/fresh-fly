export const BUSINESS_TIMEZONE = "Asia/Dhaka";
export const DHAKA_UTC_OFFSET_MINUTES = 6 * 60;

export interface UtcDateRange {
  from: Date;
  toExclusive: Date;
}

/** Bangladesh has no daylight-saving changes; local date boundaries are UTC+06:00. */
export function dhakaDateRange(date: string): UtcDateRange {
  const [year, month, day] = date.split("-").map(Number);
  const from = new Date(Date.UTC(year!, month! - 1, day!) - DHAKA_UTC_OFFSET_MINUTES * 60_000);
  const toExclusive = new Date(Date.UTC(year!, month! - 1, day! + 1) - DHAKA_UTC_OFFSET_MINUTES * 60_000);
  return { from, toExclusive };
}

export function dhakaDateString(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/** Inclusive date-only report range interpreted at Asia/Dhaka midnight boundaries. */
export function reportUtcRange(fromDate: string, toDate: string): UtcDateRange {
  const from = dhakaDateRange(fromDate).from;
  const toExclusive = dhakaDateRange(toDate).toExclusive;
  return { from, toExclusive };
}

export interface RevenueEligibility {
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentAttemptStatuses: string[];
  hasRiskHold?: boolean;
}

/**
 * SSLCommerz revenue requires a paid, non-held ledger attempt and no refund.
 * COD revenue requires delivery and an independently-confirmed collected flag.
 */
export function isRecognizedRevenue(input: RevenueEligibility): boolean {
  if (input.orderStatus === "cancelled") return false;
  if (input.paymentMethod === "sslcommerz") {
    return (
      input.paymentStatus === "paid" &&
      !input.hasRiskHold &&
      input.paymentAttemptStatuses.includes("paid") &&
      !input.paymentAttemptStatuses.includes("refund_pending") &&
      !input.paymentAttemptStatuses.includes("refunded")
    );
  }
  if (input.paymentMethod === "cod") {
    return (
      input.orderStatus === "delivered" &&
      input.paymentStatus === "paid" &&
      !input.paymentAttemptStatuses.includes("refund_pending") &&
      !input.paymentAttemptStatuses.includes("refunded")
    );
  }
  return false;
}

/**
 * Allocate an order-level discount to a store in proportion to merchandise
 * value using integer half-up rounding; delivery fees are not store revenue.
 */
export function storeNetMerchandisePoisha(
  storeGrossPoisha: number,
  orderSubtotalPoisha: number,
  orderDiscountPoisha: number,
): number {
  if (storeGrossPoisha <= 0 || orderSubtotalPoisha <= 0) return 0;
  const numerator =
    BigInt(Math.floor(orderDiscountPoisha)) * BigInt(Math.floor(storeGrossPoisha)) +
    BigInt(Math.floor(orderSubtotalPoisha / 2));
  const allocatedDiscount = Number(numerator / BigInt(Math.floor(orderSubtotalPoisha)));
  return Math.max(0, Math.floor(storeGrossPoisha) - allocatedDiscount);
}
