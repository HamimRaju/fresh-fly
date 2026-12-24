import { z } from "zod";

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/** Shared page/limit query validation for list endpoints. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

export interface Pagination {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(input: unknown): Pagination {
  const { page, limit } = paginationSchema.parse(input ?? {});
  return { page, limit, skip: (page - 1) * limit };
}
