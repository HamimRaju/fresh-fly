import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../common/api-error.js";
import type { Role } from "../common/roles.js";
import type { AuthUser } from "./authenticate.js";

/**
 * Role gates + ownership primitives (Step 03 Phase 1).
 *
 * Role middleware answers "may this role use this route category?".
 * It does NOT replace resource ownership checks: services must still verify
 * the specific record belongs to the caller (see the assert* helpers, which
 * read store/owner identity from the server-side session record only —
 * never from request params, bodies or headers).
 *
 * Denial semantics: 401 when unauthenticated, 403 when authenticated but
 * not permitted (wrong role, or right role but another owner's resource).
 */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(ApiError.unauthenticated());
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      next(ApiError.forbidden());
      return;
    }
    next();
  };
}

export const requireCustomer = requireRole("customer");
export const requireStoreManager = requireRole("store_manager");
export const requireAdmin = requireRole("admin");

/** Customer-or-staff gate for features any signed-in role may use. */
export const requireAnyRole = requireRole("customer", "store_manager", "admin");

/**
 * Can this user access resources belonging to `storeId`?
 * Admins: any store. Store managers: only their assigned store (a manager
 * with no assignment can access none). Customers: none (store resources are
 * not customer-owned).
 */
export function canAccessStore(user: AuthUser, storeId: string): boolean {
  if (user.role === "admin") return true;
  if (user.role === "store_manager") {
    return user.storeId !== null && user.storeId === storeId;
  }
  return false;
}

/** Throw 403 unless `canAccessStore` holds for the store identified server-side. */
export function assertCanAccessStore(user: AuthUser, storeId: string): void {
  if (!canAccessStore(user, storeId)) {
    throw ApiError.forbidden("Store resource belongs to another manager");
  }
}

/**
 * The store id a store manager is scoped to, regardless of any id supplied
 * in the request. Returns null for non-managers without a store scope
 * (admins use the requested/all scope explicitly in their services).
 */
export function scopedStoreId(user: AuthUser): string | null {
  return user.role === "store_manager" ? user.storeId : null;
}

/** Can this user act on a resource owned by `ownerUserId`? Owner or admin. */
export function canAccessOwnResource(user: AuthUser, ownerUserId: string): boolean {
  return user.role === "admin" || user.id === ownerUserId;
}

/** Throw 403 unless the user owns the resource (or is admin). */
export function assertCanAccessOwnResource(user: AuthUser, ownerUserId: string): void {
  if (!canAccessOwnResource(user, ownerUserId)) {
    throw ApiError.forbidden("Resource belongs to another user");
  }
}
