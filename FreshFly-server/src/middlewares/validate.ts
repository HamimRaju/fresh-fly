import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../common/api-error.js";

export interface ValidationSchemas<Body = unknown, Query = unknown, Params = unknown> {
  body?: ZodType<Body>;
  query?: ZodType<Query>;
  params?: ZodType<Params>;
}

/**
 * Validate request parts against zod schemas.
 * Parsed values land on `req.validated`; a parsed body also replaces
 * `req.body` for handlers that read it directly. Failures return a
 * generic VALIDATION_ERROR (field detail kept server-side in details).
 */
export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const validated: NonNullable<Request["validated"]> = {};
      if (schemas.params) validated.params = schemas.params.parse(req.params);
      if (schemas.query) validated.query = schemas.query.parse(req.query);
      if (schemas.body) {
        validated.body = schemas.body.parse(req.body ?? {});
        req.body = validated.body;
      }
      req.validated = validated;
      next();
    } catch (err) {
      next(ApiError.validation("Validation failed", err instanceof Error ? err.message : undefined));
    }
  };
}
