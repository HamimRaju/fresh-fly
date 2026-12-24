import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../common/api-error.js";

/**
 * Tiered fixed-window rate limiting (in-memory).
 *
 * Serverless caveat (documented in DATABASE_CONNECTION_STRATEGY.md /
 * STEP_02 report): counters are per warm instance, so limits are
 * approximate under Vercel scale-out — acceptable for the foundation;
 * a shared store (e.g. Atlas/Redis) is a pre-launch revisit if abuse
 * appears. Limits are generous by design to never break legitimate flows.
 */
interface Bucket {
  count: number;
  windowStart: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  /** Key prefix so tiers never share buckets. */
  label: string;
}

export function createRateLimiter({ windowMs, max, label }: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();

  return function rateLimiter(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const key = `${label}:${req.ip ?? "unknown"}`;
    let bucket = buckets.get(key);
    if (!bucket || now - bucket.windowStart >= windowMs) {
      bucket = { count: 0, windowStart: now };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    res.setHeader("x-ratelimit-limit", String(max));
    res.setHeader("x-ratelimit-remaining", String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) {
      res.setHeader("retry-after", String(Math.ceil((bucket.windowStart + windowMs - now) / 1000)));
      next(ApiError.rateLimited());
      return;
    }
    next();
  };
}

/** Applied to all API traffic. */
export const generalRateLimiter = createRateLimiter({
  label: "general",
  windowMs: 60_000,
  max: 300,
});

/** Stricter tier reserved for auth endpoints (mounted ahead of Better Auth). */
export const authRateLimiter = createRateLimiter({
  label: "auth",
  windowMs: 60_000,
  max: 100,
});
