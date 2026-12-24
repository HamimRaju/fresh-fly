import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../integrations/better-auth/auth.js";
import { normalizeRole, type Role } from "../common/roles.js";
import { ApiError } from "../common/api-error.js";

/**
 * Session resolution + authenticationrequirement (Step 03 Phase 1).
 *
 * `authenticate` is tolerant: it resolves the Better Auth session from the
 * real signed cookie (no manual reconstruction) and attaches a normalized
 * server-side identity to `req.authUser`, or leaves it undefined for
 * anonymous requests. Unknown/garbage roles degrade to `customer`.
 * `requireAuth` then rejects anonymous requests with 401.
 *
 * Authorization (which roles may do what) lives in authorize.ts; ownership
 * of individual resources is checked in services, never here.
 */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  image: string | null;
  emailVerified: boolean;
  status: "active" | "suspended";
  role: Role;
  storeId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export function toAuthUser(user: Record<string, unknown>): AuthUser {
  return {
    id: String(user.id ?? ""),
    email: typeof user.email === "string" ? user.email : "",
    name: typeof user.name === "string" ? user.name : "",
    phone: typeof user.phone === "string" && user.phone ? user.phone : null,
    image: typeof user.image === "string" ? user.image : null,
    emailVerified: user.emailVerified === true,
    status: user.status === undefined || user.status === null || user.status === "active" ? "active" : "suspended",
    role: normalizeRole(user.role),
    storeId: typeof user.storeId === "string" && user.storeId ? user.storeId : null,
    createdAt: (user.createdAt as Date | string) ?? "",
    updatedAt: (user.updatedAt as Date | string) ?? "",
  };
}

/** Resolve the session for a request's headers (null = no valid session). */
export async function resolveSession(headers: Request["headers"]) {
  const result = await auth.api.getSession({ headers: fromNodeHeaders(headers) });
  if (!result || !result.user) return null;
  return toAuthUser(result.user as unknown as Record<string, unknown>);
}

/** Tolerant session resolution: anonymous requests continue without authUser. */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveSession(req.headers);
    if (user) req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Reject anonymous requests. Mount after `authenticate`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(ApiError.unauthenticated());
    return;
  }
  if (req.authUser.status === "suspended") {
    next(ApiError.forbidden("Account is suspended"));
    return;
  }
  next();
}
