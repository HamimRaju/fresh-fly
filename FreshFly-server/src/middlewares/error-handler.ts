import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../common/api-error.js";
import { sendError } from "../common/envelope.js";
import { logger } from "../utils/logger.js";
import { isProduction } from "../config/env.js";
import multer from "multer";

/** Unmatched route → standard NOT_FOUND envelope. Mount last. */
export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, ApiError.notFound(`Route not found: ${req.method} ${req.path}`));
}

/**
 * Global error handler. ApiError passes through with its safe message;
 * body-parser SyntaxErrors become VALIDATION_ERROR; everything else is a
 * generic 500 (detail logged server-side with the request id only).
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    if (err.status >= 500) {
      logger.error("api error", { requestId: req.requestId, code: err.code });
    }
    sendError(res, err);
    return;
  }

  if (err instanceof SyntaxError && "body" in (err as { body?: unknown })) {
    sendError(res, ApiError.validation("Malformed JSON body"));
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      sendError(res, ApiError.payloadTooLarge("Image files must be 5 MB or smaller."));
      return;
    }
    sendError(res, ApiError.validation("Upload exactly one image file."));
    return;
  }

  logger.error("unhandled error", {
    requestId: req.requestId,
    name: err instanceof Error ? err.name : typeof err,
    message: err instanceof Error ? err.message : "unknown",
    stack: isProduction ? undefined : err instanceof Error ? err.stack : undefined,
  });
  sendError(res, ApiError.internal());
}
