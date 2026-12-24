import type { Response } from "express";
import { ApiError } from "./api-error.js";

/**
 * Standard response envelope (Step 01 decision):
 * success `{ success: true, data, message? }`, lists add
 * `meta: { page, limit, total, totalPages }`, error via sendError().
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(res: Response, data: T, status = 200, message?: string): void {
  res.status(status).json({ success: true, data, ...(message ? { message } : {}) });
}

export function sendList<T>(
  res: Response,
  data: T[],
  meta: PaginationMeta,
  status = 200,
): void {
  res.status(status).json({ success: true, data, meta });
}

export function sendError(res: Response, error: ApiError): void {
  res.status(error.status).json({
    success: false,
    error: { code: error.code, message: error.message },
  });
}

export function buildMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: limit > 0 ? Math.ceil(total / limit) : 0 };
}
