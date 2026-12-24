import type { NextFunction, Request, Response } from "express";
import { isProduction } from "../config/env.js";

/**
 * Baseline security headers for API responses (no extra dependency).
 * The Next.js client sets its own page-level CSP; these headers target
 * JSON/API responses. HSTS is emitted only in production (TLS-terminated).
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "DENY");
  res.setHeader("referrer-policy", "no-referrer");
  res.setHeader("cross-origin-resource-policy", "same-site");
  res.setHeader("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
  if (isProduction) {
    res.setHeader("strict-transport-security", "max-age=31536000; includeSubDomains");
  }
  next();
}
