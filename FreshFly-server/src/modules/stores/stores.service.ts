import { Types } from "mongoose";
import { ObjectId, type Document } from "mongodb";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { slugify, uniqueSlug } from "../../common/slug.js";
import { escapeRegExp } from "../../common/model-registry.js";
import { logger } from "../../utils/logger.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import {
  canTransitionStore,
  getStoreModel,
  type StoreDoc,
  type StoreStatus,
} from "./stores.model.js";
import type {
  AdminUpdateStoreInput,
  CreateStoreInput,
  UpdateOwnStoreInput,
} from "./stores.validator.js";

export interface StoreDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo: string | null;
  cover: string | null;
  address: { street: string; area: string; city: string; postalCode: string };
  hours: string;
  isOpen: boolean;
  geo: { lat: number; lng: number } | null;
  status: StoreStatus;
  managerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

type StoreLean = StoreDoc & { _id: unknown };

export function toStoreDto(doc: StoreLean): StoreDto {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? "",
    logo: doc.logo ?? null,
    cover: doc.cover ?? null,
    address: {
      street: doc.address?.street ?? "",
      area: doc.address?.area ?? "",
      city: doc.address?.city ?? "",
      postalCode: doc.address?.postalCode ?? "",
    },
    hours: doc.hours ?? "",
    isOpen: doc.isOpen,
    geo: doc.geo ? { lat: doc.geo.lat as number, lng: doc.geo.lng as number } : null,
    status: doc.status,
    managerId: doc.managerId ? String(doc.managerId) : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Resolve a store by slug or ObjectId; null when absent/invalid. */
export async function findStoreBySlugOrId(idOrSlug: string) {
  const Store = await getStoreModel();
  if (Types.ObjectId.isValid(idOrSlug) && /^[a-f\d]{24}$/i.test(idOrSlug)) {
    const byId = await Store.findById(idOrSlug).lean();
    if (byId) return byId as StoreLean;
  }
  const bySlug = await Store.findOne({ slug: idOrSlug }).lean();
  return (bySlug as StoreLean | null) ?? null;
}

export async function listPublicStores(query: { q?: string; area?: string; page: number; limit: number }) {
  const Store = await getStoreModel();
  const filter: Record<string, unknown> = { status: "verified" };
  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ name: rx }, { description: rx }];
  }
  if (query.area) filter["address.area"] = new RegExp(escapeRegExp(query.area), "i");
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Store.find(filter).sort({ name: 1 }).skip(skip).limit(query.limit).lean(),
    Store.countDocuments(filter),
  ]);
  return { items: docs.map((d) => toStoreDto(d as StoreLean)), total };
}

export async function listAdminStores(
  query: { status?: StoreStatus; page: number; limit: number },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Store = await getStoreModel();
  const filter: Record<string, unknown> = query.status ? { status: query.status } : {};
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Store.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Store.countDocuments(filter),
  ]);
  return { items: docs.map((d) => toStoreDto(d as StoreLean)), total };
}

export async function createStore(input: CreateStoreInput, actorId: string): Promise<StoreDto> {
  await assertAdminActor(actorId);
  const Store = await getStoreModel();
  const slug = await uniqueSlug(slugify(input.name), async (s) =>
    Boolean(await Store.exists({ slug: s })),
  );
  const doc = await Store.create({
    name: input.name,
    slug,
    description: input.description ?? "",
    logo: input.logo ?? null,
    cover: input.cover ?? null,
    address: input.address ?? {},
    hours: input.hours ?? "",
    isOpen: input.isOpen ?? true,
    geo: input.geo ?? undefined,
    status: "pending",
    managerId: null,
  });
  const dto = toStoreDto(doc.toObject() as StoreLean);
  await recordAdminAction(actorId, {
    action: "store.created",
    targetType: "store",
    targetId: dto.id,
    details: { status: dto.status },
  });
  return dto;
}

/**
 * Admin moderation. Manager assignment keeps both directions consistent:
 * `store.managerId` here and the user's `storeId` via the Phase 1 trusted
 * writer. Assigning a user without the store_manager role is refused (409);
 * replacing/unassigning clears the previous manager's store scope.
 */
export async function adminUpdateStore(
  id: string,
  input: AdminUpdateStoreInput,
  actorId: string,
): Promise<StoreDto> {
  await assertAdminActor(actorId);
  if (!/^[a-f\d]{24}$/i.test(id)) throw ApiError.validation("Invalid store id");
  const Store = await getStoreModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  let result: StoreDto | null = null;
  try {
    await session.withTransaction(async () => {
      const store = await Store.findById(id).session(session);
      if (!store) throw ApiError.notFound("Store not found");
      const oldStatus = store.status;
      const previousManagerId = store.managerId ? String(store.managerId) : null;
      const storeId = String(store._id);
      const users = conn.collection<Document>("user");
      const updatedFields: string[] = [];

      if (input.name !== undefined) {
        store.name = input.name;
        store.slug = await uniqueSlug(slugify(input.name), async (candidate) =>
          Boolean(await Store.exists({ slug: candidate, _id: { $ne: store._id } })),
        );
        updatedFields.push("name");
      }
      if (input.description !== undefined) {
        store.description = input.description;
        updatedFields.push("description");
      }
      if (input.logo !== undefined) {
        store.logo = input.logo;
        updatedFields.push("logo");
      }
      if (input.cover !== undefined) {
        store.cover = input.cover;
        updatedFields.push("cover");
      }
      if (input.hours !== undefined) {
        store.hours = input.hours;
        updatedFields.push("hours");
      }
      if (input.isOpen !== undefined) {
        store.isOpen = input.isOpen;
        updatedFields.push("isOpen");
      }
      if (input.geo !== undefined) {
        store.geo = input.geo ?? undefined;
        updatedFields.push("geo");
      }
      if (input.address !== undefined) {
        for (const [key, value] of Object.entries(input.address)) {
          if (value !== undefined) store.set(`address.${key}`, value);
        }
        updatedFields.push("address");
      }

      if (input.status !== undefined && input.status !== store.status) {
        if (!canTransitionStore(store.status, input.status)) {
          throw ApiError.conflict(`Store status cannot move from ${store.status} to ${input.status}`);
        }
        store.status = input.status;
        updatedFields.push("status");
      }

      if (input.managerId !== undefined && input.managerId !== previousManagerId) {
        const nextManagerId = input.managerId;
        let nextUserId: ObjectId | string | null = null;
        if (nextManagerId !== null) {
          if (!/^[a-f\d]{24}$/i.test(nextManagerId)) {
            throw ApiError.validation("managerId must be a valid user id");
          }
          const candidates: Array<ObjectId | string> = [new ObjectId(nextManagerId), nextManagerId];
          let target: Document | null = null;
          for (const candidate of candidates) {
            target = await users.findOne(
              { _id: candidate, isTestData: { $ne: true } } as never,
              { session },
            );
            if (target) {
              nextUserId = candidate;
              break;
            }
          }
          if (!target) throw ApiError.validation("managerId does not refer to an existing user");
          if (target.role !== "store_manager") {
            throw ApiError.conflict("Assigned user must have the store_manager role");
          }
          if (target.status === "suspended") {
            throw ApiError.conflict("Suspended users cannot be assigned as store managers");
          }
          if (target.storeId && target.storeId !== storeId) {
            throw ApiError.conflict("Manager is already assigned to another store");
          }
        }

        if (previousManagerId) {
          const priorIds: Array<ObjectId | string> = /^[a-f\d]{24}$/i.test(previousManagerId)
            ? [new ObjectId(previousManagerId), previousManagerId]
            : [previousManagerId];
          await users.updateOne(
            {
              _id: { $in: priorIds },
              role: "store_manager",
              storeId,
              isTestData: { $ne: true },
            } as never,
            { $set: { storeId: null, updatedAt: new Date() } },
            { session },
          );
        }

        if (nextManagerId !== null && nextUserId !== null) {
          const assigned = await users.updateOne(
            {
              _id: nextUserId,
              role: "store_manager",
              isTestData: { $ne: true },
              $or: [{ storeId: null }, { storeId }, { storeId: { $exists: false } }],
            } as never,
            { $set: { storeId, updatedAt: new Date() } },
            { session },
          );
          if (assigned.modifiedCount !== 1) {
            throw ApiError.conflict("Manager was assigned concurrently; please retry");
          }
        }
        store.managerId = nextManagerId ? new Types.ObjectId(nextManagerId) : null;
        updatedFields.push("managerId");
        logger.info("store manager assignment updated", { storeId });
      }

      await store.save({ session });
      const dto = toStoreDto(store.toObject() as StoreLean);
      await recordAdminAction(
        actorId,
        {
          action: "store.updated",
          targetType: "store",
          targetId: dto.id,
          details: {
            changedFields: updatedFields.join(","),
            ...(oldStatus !== dto.status ? { statusFrom: oldStatus, statusTo: dto.status } : {}),
            ...(input.managerId !== undefined ? { managerAssignment: input.managerId ? "assigned" : "unassigned" } : {}),
          },
        },
        session,
      );
      result = dto;
    });
    if (!result) throw ApiError.internal("Store update did not complete");
    return result;
  } catch (err) {
    const error = err as { code?: number; errorLabels?: string[] };
    if (error?.code === 11000) throw ApiError.conflict("Store slug or manager assignment already exists");
    if (
      error?.code === 112 ||
      error?.code === 251 ||
      error?.errorLabels?.includes("TransientTransactionError")
    ) {
      throw ApiError.conflict("Store changed concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/** Manager edits own store profile only; status/managerId are not settable here. */
export async function updateOwnStore(storeId: string, input: UpdateOwnStoreInput): Promise<StoreDto> {
  const Store = await getStoreModel();
  const { address, geo, ...rest } = input;
  const $set: Record<string, unknown> = { ...rest };
  if (address) {
    for (const [k, v] of Object.entries(address)) {
      if (v !== undefined) $set[`address.${k}`] = v;
    }
  }
  if (geo !== undefined) $set.geo = geo ?? undefined;
  const doc = await Store.findByIdAndUpdate(storeId, { $set }, { new: true, runValidators: true });
  if (!doc) throw ApiError.notFound("Store not found");
  return toStoreDto(doc.toObject() as StoreLean);
}
