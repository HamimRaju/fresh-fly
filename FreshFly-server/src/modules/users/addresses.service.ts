import { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { getCustomerAddressModel, type CustomerAddressDoc } from "./addresses.model.js";
import type { CreateAddressInput, UpdateAddressInput } from "./addresses.validator.js";

/**
 * Customer address book (Phase 5). Every query is scoped by the session user
 * id: another customer's address is indistinguishable from a missing one (404).
 * Default-address invariant: exactly one default when any address exists,
 * enforced by a partial unique index and by transactional unset-then-set writes.
 */

export const MAX_ADDRESSES_PER_CUSTOMER = 10;

export interface AddressDto {
  id: string;
  label: string | null;
  name: string;
  phone: string;
  street: string;
  apartment: string | null;
  area: string | null;
  city: string;
  postalCode: string | null;
  notes: string | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Fields frozen onto an order at placement — no ids, owner, label or default flag. */
export interface AddressSnapshot {
  name: string;
  phone: string;
  street: string;
  apartment: string | null;
  area: string | null;
  city: string;
  postalCode: string | null;
  notes: string | null;
}

type AddressLean = CustomerAddressDoc & { _id: unknown };

export function toAddressDto(doc: AddressLean): AddressDto {
  return {
    id: String(doc._id),
    label: doc.label ?? null,
    name: doc.name,
    phone: doc.phone,
    street: doc.street,
    apartment: doc.apartment ?? null,
    area: doc.area ?? null,
    city: doc.city,
    postalCode: doc.postalCode ?? null,
    notes: doc.notes ?? null,
    isDefault: doc.isDefault === true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toAddressSnapshot(doc: {
  name: string;
  phone: string;
  street: string;
  apartment?: string | null;
  area?: string | null;
  city: string;
  postalCode?: string | null;
  notes?: string | null;
}): AddressSnapshot {
  return {
    name: doc.name,
    phone: doc.phone,
    street: doc.street,
    apartment: doc.apartment ?? null,
    area: doc.area ?? null,
    city: doc.city,
    postalCode: doc.postalCode ?? null,
    notes: doc.notes ?? null,
  };
}

function objectIdOrNull(id: string): Types.ObjectId | null {
  return Types.ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id) ? new Types.ObjectId(id) : null;
}

/** Run a multi-document address write in a transaction; contention → retryable 409. */
async function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result as T;
  } catch (err) {
    const e = err as { code?: number; errorLabels?: string[] };
    if (e?.code === 11000) throw ApiError.conflict("Address changed concurrently; please retry");
    if (Array.isArray(e?.errorLabels) && e.errorLabels.includes("TransientTransactionError")) {
      throw ApiError.conflict("Address changed concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function listAddresses(userId: string): Promise<AddressDto[]> {
  const Address = await getCustomerAddressModel();
  const docs = await Address.find({ userId }).sort({ isDefault: -1, createdAt: 1 }).lean();
  return docs.map((d) => toAddressDto(d as AddressLean));
}

export async function countAddresses(userId: string): Promise<{ count: number; defaultAddressId: string | null }> {
  const Address = await getCustomerAddressModel();
  const [count, def] = await Promise.all([
    Address.countDocuments({ userId }),
    Address.findOne({ userId, isDefault: true }).select("_id").lean(),
  ]);
  return { count, defaultAddressId: def ? String(def._id) : null };
}

export async function createAddress(userId: string, input: CreateAddressInput): Promise<AddressDto> {
  const created = await inTransaction(async (session) => {
    const Address = await getCustomerAddressModel();
    const existing = await Address.countDocuments({ userId }).session(session);
    if (existing >= MAX_ADDRESSES_PER_CUSTOMER) {
      throw ApiError.conflict("Address limit reached", { max: MAX_ADDRESSES_PER_CUSTOMER });
    }
    const makeDefault = input.isDefault === true || existing === 0;
    if (makeDefault) {
      await Address.updateMany({ userId, isDefault: true }, { $set: { isDefault: false } }, { session });
    }
    const [doc] = await Address.create(
      [{ ...input, userId, isDefault: makeDefault }],
      { session },
    );
    return doc!.toObject() as AddressLean;
  });
  return toAddressDto(created);
}

export async function updateAddress(userId: string, id: string, input: UpdateAddressInput): Promise<AddressDto> {
  const oid = objectIdOrNull(id);
  if (!oid) throw ApiError.notFound("Address not found");
  const Address = await getCustomerAddressModel();
  const doc = await Address.findOneAndUpdate(
    { _id: oid, userId },
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!doc) throw ApiError.notFound("Address not found");
  return toAddressDto(doc as AddressLean);
}

/**
 * Delete an address. Orders are unaffected (they hold their own snapshot).
 * Deleting the default promotes the most recently updated remaining address,
 * so a customer with addresses always has a default.
 */
export async function deleteAddress(userId: string, id: string): Promise<{ id: string; newDefaultAddressId: string | null }> {
  const oid = objectIdOrNull(id);
  if (!oid) throw ApiError.notFound("Address not found");
  return inTransaction(async (session) => {
    const Address = await getCustomerAddressModel();
    const removed = await Address.findOneAndDelete({ _id: oid, userId }, { session }).lean();
    if (!removed) throw ApiError.notFound("Address not found");
    let newDefaultAddressId: string | null = null;
    if (removed.isDefault) {
      const next = await Address.findOneAndUpdate(
        { userId },
        { $set: { isDefault: true } },
        { sort: { updatedAt: -1 }, returnDocument: "after", session },
      ).lean();
      newDefaultAddressId = next ? String(next._id) : null;
    }
    return { id: String(removed._id), newDefaultAddressId };
  });
}

/** Make `id` the sole default. Idempotent. Unset-then-set keeps the partial unique index satisfied. */
export async function setDefaultAddress(userId: string, id: string): Promise<AddressDto> {
  const oid = objectIdOrNull(id);
  if (!oid) throw ApiError.notFound("Address not found");
  const doc = await inTransaction(async (session) => {
    const Address = await getCustomerAddressModel();
    const target = await Address.findOne({ _id: oid, userId }).session(session).lean();
    if (!target) throw ApiError.notFound("Address not found");
    await Address.updateMany(
      { userId, isDefault: true, _id: { $ne: oid } },
      { $set: { isDefault: false } },
      { session },
    );
    const updated = await Address.findOneAndUpdate(
      { _id: oid, userId },
      { $set: { isDefault: true } },
      { returnDocument: "after", session },
    ).lean();
    return updated as AddressLean;
  });
  return toAddressDto(doc);
}

/**
 * Resolve an owned address into a snapshot for checkout. Runs inside the
 * order placement transaction so a concurrent delete cannot slip through.
 */
export async function getOwnAddressSnapshot(
  userId: string,
  id: string,
  session?: ClientSession,
): Promise<AddressSnapshot> {
  const oid = objectIdOrNull(id);
  if (!oid) throw ApiError.notFound("Address not found");
  const Address = await getCustomerAddressModel();
  const query = Address.findOne({ _id: oid, userId });
  if (session) query.session(session);
  const doc = await query.lean();
  if (!doc) throw ApiError.notFound("Address not found");
  return toAddressSnapshot(doc);
}
