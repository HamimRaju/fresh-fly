import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

/**
 * Customer address book (Phase 5). A separate collection rather than an array
 * on `users`: the `user` collection is owned by Better Auth and domain code
 * must not write it. Orders never reference this collection for display —
 * they snapshot the address at placement, so edits/deletes here never rewrite
 * order history.
 */
export const customerAddressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    label: { type: String, trim: true, maxlength: 40, default: null },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    street: { type: String, required: true, trim: true, maxlength: 200 },
    apartment: { type: String, trim: true, maxlength: 100, default: null },
    area: { type: String, trim: true, maxlength: 100, default: null },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20, default: null },
    notes: { type: String, trim: true, maxlength: 500, default: null },
    isDefault: { type: Boolean, default: false },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { timestamps: true },
);

customerAddressSchema.index({ userId: 1, createdAt: 1 });
/** At most one default address per customer — enforced by the database, not just code. */
customerAddressSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { isDefault: true }, name: "uniq_default_address_per_user" },
);

export type CustomerAddressDoc = InferSchemaType<typeof customerAddressSchema>;

export function getCustomerAddressModel() {
  return getModel<CustomerAddressDoc>("CustomerAddress", (conn) =>
    conn.model<CustomerAddressDoc>("CustomerAddress", customerAddressSchema, "addresses"),
  );
}
