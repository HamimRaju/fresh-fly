import { env } from "../../config/env.js";
import { getDeliverySettings } from "./delivery-config.service.js";

/**
 * Delivery coverage by configured area list (business logic §1).
 * Areas come from `DELIVERY_COVERAGE_AREAS` (comma-separated, server env).
 * Real zones/fees are an open product decision — until configured, coverage
 * fails closed (`covered:false, configured:false`) rather than promising
 * delivery everywhere.
 */
export function configuredAreas(): string[] {
  const raw = env.DELIVERY_COVERAGE_AREAS;
  if (!raw) return [];
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

/** Pure matcher (unit-tested): case-insensitive containment either direction. */
export function matchCoverage(address: string, areas: string[]): { covered: boolean; matchedArea: string | null } {
  const needle = address.trim().toLowerCase();
  if (!needle) return { covered: false, matchedArea: null };
  for (const area of areas) {
    const a = area.trim().toLowerCase();
    if (a && (needle.includes(a) || a.includes(needle))) {
      return { covered: true, matchedArea: area };
    }
  }
  return { covered: false, matchedArea: null };
}

export async function checkCoverage(address: string) {
  const { coverageAreas: areas } = await getDeliverySettings();
  const { covered, matchedArea } = matchCoverage(address, areas);
  return { address, covered, matchedArea, configured: areas.length > 0 };
}
