import { ObjectId, type Document, type Filter } from "mongodb";
import { getDb } from "../../config/db.js";
import { normalizeRole, type Role } from "../../common/roles.js";
import { ApiError } from "../../common/api-error.js";
import { logger } from "../../utils/logger.js";

/**
 * Trusted server-side role assignment (Step 03 Phase 1).
 *
 * This is the ONLY code path that writes `role`/`storeId` on the Better Auth
 * user record. It is never exposed as a public HTTP endpoint: callers are
 * the operator-run admin bootstrap script (scripts/bootstrap-admin.ts) and,
 * in a later phase, audited admin operations. It writes through the driver
 * directly because Better Auth deliberately refuses these fields as input
 * (`input: false` + databaseHooks stripping them) — see auth.ts.
 *
 * The MongoDB adapter stores user ids as ObjectIds; queries try the
 * ObjectId form first, then the raw string, so both shapes are covered.
 */

export interface AssignedUser {
  id: string;
  role: Role;
  storeId: string | null;
}

function idCandidates(id: string): Array<ObjectId | string> {
  const candidates: Array<ObjectId | string> = [];
  if (ObjectId.isValid(id)) candidates.push(new ObjectId(id));
  candidates.push(id);
  return candidates;
}

async function findUserDoc(id: string) {
  const users = getDb().collection<Document>("user");
  for (const candidate of idCandidates(id)) {
    const doc = await users.findOne({ _id: candidate } as Filter<Document>);
    if (doc) return doc;
  }
  return null;
}

export async function findUserByEmail(email: string) {
  return getDb().collection("user").findOne({ email: email.toLowerCase() });
}

export async function hasAdminUser(): Promise<boolean> {
  const doc = await getDb().collection("user").findOne({ role: "admin" }, { projection: { _id: 1 } });
  return doc !== null;
}

/**
 * Assign a role (and store association) to an existing user.
 * Invariants: customers/admins carry no storeId; a store_manager may carry
 * one (exactly one store, enforced by later store-management phases).
 * Throws a generic Error if the user does not exist; logs ids/role only.
 */
export async function assignUserRole(
  userId: string,
  role: Role,
  storeId: string | null = null,
): Promise<AssignedUser> {
  const existing = await findUserDoc(userId);
  if (!existing) throw new Error("User not found");

  const effectiveStoreId = role === "store_manager" ? storeId : null;
  const filter: Filter<Document> = { _id: existing._id };
  if (role === "store_manager" && effectiveStoreId) {
    filter.$or = [
      { role: { $ne: "store_manager" } },
      { storeId: { $in: [null, effectiveStoreId] } },
    ];
  }
  const result = await getDb()
    .collection("user")
    .updateOne(
      filter,
      {
        $set: {
          role,
          storeId: effectiveStoreId,
          updatedAt: new Date(),
        },
      },
    );
  if (result.matchedCount !== 1) {
    throw ApiError.conflict("Manager is already assigned to another store");
  }

  logger.info("trusted role assignment applied", { userId, role });
  return { id: userId, role: normalizeRole(role), storeId: effectiveStoreId };
}

/** Read back the trusted role/storeId for a user id (least-privilege fallback). */
export async function readUserRole(
  userId: string,
): Promise<{ role: Role; storeId: string | null } | null> {
  const doc = await findUserDoc(userId);
  if (!doc) return null;
  return {
    role: normalizeRole(doc.role),
    storeId: typeof doc.storeId === "string" && doc.storeId ? doc.storeId : null,
  };
}
