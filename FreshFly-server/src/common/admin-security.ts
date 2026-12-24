import { ObjectId, type Document, type Filter } from "mongodb";
import type { ClientSession } from "mongoose";
import { ApiError } from "./api-error.js";
import { connectMongoose, getDb } from "../config/db.js";
import { getAdminAuditModel } from "../modules/admin/admin.model.js";

export type AdminAuditDetails = Record<string, string | number | boolean | null>;

export interface AdminAuditInput {
  action: string;
  targetType: string;
  targetId: string;
  details?: AdminAuditDetails;
}

function userIdCandidates(id: string): Array<ObjectId | string> {
  const candidates: Array<ObjectId | string> = [];
  if (ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id)) candidates.push(new ObjectId(id));
  candidates.push(id);
  return candidates;
}

/** Re-check the persisted principal; the session role alone is not authority. */
export async function assertAdminActor(actorId: string, session?: ClientSession): Promise<void> {
  const collection = session
    ? (await connectMongoose()).collection<Document>("user")
    : getDb().collection<Document>("user");
  for (const _id of userIdCandidates(actorId)) {
    const user = await collection.findOne(
      { _id } as Filter<Document>,
      { projection: { role: 1, status: 1 }, ...(session ? { session } : {}) },
    );
    if (user) {
      if (
        user.role !== "admin" ||
        (user.status !== undefined && user.status !== null && user.status !== "active")
      ) {
        throw ApiError.forbidden("Admin privileges are required");
      }
      return;
    }
  }
  throw ApiError.forbidden("Admin privileges are required");
}

/**
 * Append-only audit record. Callers pass only whitelisted, non-secret change
 * metadata; mutation services invoke this after successful writes or in the
 * same Mongo transaction when one is available.
 */
export async function recordAdminAction(
  actorId: string,
  input: AdminAuditInput,
  session?: ClientSession,
): Promise<void> {
  await assertAdminActor(actorId, session);
  const Audit = await getAdminAuditModel();
  await Audit.create(
    [
      {
        actorId: new ObjectId(actorId),
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        details: input.details ?? {},
      },
    ],
    session ? { session } : undefined,
  );
}
