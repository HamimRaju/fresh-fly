import { env } from "../../config/env.js";
import { getDeliverySettings } from "../delivery/delivery-config.service.js";

/**
 * Reusable server-side pricing engine (Phase 3).
 *
 * All money is integer poisha; no floating-point arithmetic is used for
 * amounts (discount percentages are computed with integer half-up rounding
 * in coupons.service). Prices ALWAYS come from resolved MongoDB product
 * documents — this module never accepts client amounts.
 *
 * Delivery fee: returned only when a delivery method is requested AND the
 * corresponding fee is configured in server env. Otherwise `null` (never
 * invented) and totals exclude delivery.
 */
export interface PricingLineInput {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string | null;
  sku?: string | null;
  storeId: string;
  pricePoisha: number;
  quantity: number;
  availableQty: number;
  purchasable: boolean;
  unavailableReason?: string;
}

export interface PricedLine extends PricingLineInput {
  lineSubtotalPoisha: number;
  inStock: boolean;
}

export interface PricingBreakdown {
  currency: "BDT";
  lines: PricedLine[];
  itemCount: number;
  subtotalPoisha: number;
  discountPoisha: number;
  deliveryFeePoisha: number | null;
  totalPoisha: number;
}

export type DeliveryMethod = "standard" | "express";

/** Configured fee for a method, or null when unconfigured (never invented). */
export function deliveryFeeFor(method?: DeliveryMethod | null): number | null {
  if (!method) return null;
  if (method === "standard") return env.DELIVERY_FEE_STANDARD_POISHA ?? null;
  return env.DELIVERY_FEE_EXPRESS_POISHA ?? null;
}

/** Admin-managed settings override env defaults; money remains integer poisha. */
export async function configuredDeliveryFeeFor(method?: DeliveryMethod | null): Promise<number | null> {
  if (!method) return null;
  const settings = await getDeliverySettings();
  return method === "standard" ? settings.standardFeePoisha : settings.expressFeePoisha;
}

/**
 * Price resolved lines. Only purchasable lines (active product, store not
 * suspended, quantity ≤ available) count toward subtotal/discount base;
 * other lines stay visible with flags for the client to surface/repair.
 */
export function priceLines(
  lines: PricingLineInput[],
  opts: { discountPoisha?: number; deliveryMethod?: DeliveryMethod | null } = {},
): PricingBreakdown {
  const priced: PricedLine[] = lines.map((l) => ({
    ...l,
    lineSubtotalPoisha: Math.floor(l.pricePoisha) * Math.floor(l.quantity),
    inStock: l.availableQty >= l.quantity,
  }));
  const purchasable = priced.filter((l) => l.purchasable);
  const subtotalPoisha = purchasable.reduce((sum, l) => sum + l.lineSubtotalPoisha, 0);
  const discountPoisha = Math.min(Math.max(0, Math.floor(opts.discountPoisha ?? 0)), subtotalPoisha);
  const deliveryFeePoisha = deliveryFeeFor(opts.deliveryMethod);
  return {
    currency: "BDT",
    lines: priced,
    itemCount: purchasable.reduce((sum, l) => sum + l.quantity, 0),
    subtotalPoisha,
    discountPoisha,
    deliveryFeePoisha,
    totalPoisha: subtotalPoisha - discountPoisha + (deliveryFeePoisha ?? 0),
  };
}
