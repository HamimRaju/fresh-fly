import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

export const STORE_STATUSES = ["pending", "verified", "rejected", "suspended"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

const addressSchema = new Schema(
  {
    street: { type: String, trim: true, maxlength: 200, default: "" },
    area: { type: String, trim: true, maxlength: 100, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    postalCode: { type: String, trim: true, maxlength: 20, default: "" },
  },
  { _id: false },
);

const geoSchema = new Schema(
  {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  { _id: false },
);

export const storeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    logo: { type: String, trim: true, maxlength: 2048, default: null },
    cover: { type: String, trim: true, maxlength: 2048, default: null },
    address: { type: addressSchema, default: () => ({}) },
    hours: { type: String, trim: true, maxlength: 200, default: "" },
    isOpen: { type: Boolean, default: true },
    geo: { type: geoSchema, default: undefined },
    status: { type: String, enum: STORE_STATUSES, default: "pending", index: true },
    // Canonical ownership direction: store.managerId → Better Auth user.
    // The user's `storeId` mirrors it via assignUserRole (Phase 1 trusted writer).
    managerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  },
  { timestamps: true },
);

export type StoreDoc = InferSchemaType<typeof storeSchema>;

export function getStoreModel() {
  return getModel<StoreDoc>("Store", (conn) => conn.model<StoreDoc>("Store", storeSchema));
}

/** Allowed admin status transitions; anything else is a 409 conflict. */
export const STORE_STATUS_TRANSITIONS: Record<StoreStatus, StoreStatus[]> = {
  pending: ["verified", "rejected", "suspended"],
  verified: ["suspended"],
  suspended: ["verified"],
  rejected: ["pending"],
};

export function canTransitionStore(from: StoreStatus, to: StoreStatus): boolean {
  return STORE_STATUS_TRANSITIONS[from].includes(to);
}
