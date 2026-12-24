import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Correlation id assigned per request (also echoed as X-Request-Id). */
      requestId?: string;
      /** Zod-validated inputs populated by the validate middleware. */
      validated?: { body?: unknown; query?: unknown; params?: unknown };
    }
  }
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header("x-request-id");
  req.requestId = incoming && incoming.length <= 128 ? incoming : randomUUID();
  res.setHeader("x-request-id", req.requestId);
  next();
}
