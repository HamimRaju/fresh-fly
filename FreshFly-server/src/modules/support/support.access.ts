import { ObjectId } from "mongodb";
import type { ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import type { Role } from "../../common/roles.js";
import { assertAdminActor } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";

export interface SupportActor {
  id: string;
  role: Role;
  storeId: string | null;
}

function idCandidates(id: string): Array<ObjectId | string> {
  return /^[a-f\d]{24}$/i.test(id) ? [new ObjectId(id), id] : [id];
}

export function normalizeStoredId(value: unknown): string | null {
  if (typeof value === "string" && /^[a-f\d]{24}$/i.test(value)) return value;
  if (value && typeof value === "object" && /^[a-f\d]{24}$/i.test(String(value))) return String(value);
  return null;
}

/**
 * Ticket access does not rely on role/store claims supplied by a request.
 * The session id is re-resolved against Better Auth's persisted user record.
 */
export async function getSupportActor(
  actorId: string,
  expectedRole?: Role,
  session?: ClientSession,
): Promise<SupportActor> {
  const conn = await connectMongoose();
  let user: Record<string, unknown> | null = null;
  for (const _id of idCandidates(actorId)) {
    user = await conn.collection("user").findOne(
      { _id } as never,
      {
        projection: { role: 1, status: 1, storeId: 1 },
        ...(session ? { session } : {}),
      } as never,
    ) as Record<string, unknown> | null;
    if (user) break;
  }
  if (!user || (user.status !== undefined && user.status !== null && user.status !== "active")) {
    throw ApiError.forbidden("Active support access is required");
  }

  const role = user.role;
  if (role !== "customer" && role !== "store_manager" && role !== "admin") {
    throw ApiError.forbidden("Support access is required");
  }
  if (expectedRole && role !== expectedRole) throw ApiError.forbidden("This support action is not permitted");
  if (role === "admin") await assertAdminActor(actorId, session);

  const storeId = role === "store_manager" ? normalizeStoredId(user.storeId) : null;
  if (role === "store_manager" && !storeId) {
    throw ApiError.forbidden("An assigned store is required for support access");
  }
  return { id: actorId, role, storeId };
}
