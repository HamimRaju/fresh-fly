import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";
import { ORDER_STATUSES, PAYMENT_STATUSES, STOCK_STATES } from "./state-machine.js";

/** Immutable snapshot of the delivery address at placement (legal/financial record). */
export const addressSnapshotSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    phone: { type: String, required: true, maxlength: 20 },
    street: { type: String, required: true, maxlength: 200 },
    apartment: { type: String, default: null, maxlength: 100 },
    area: { type: String, default: null, maxlength: 100 },
    city: { type: String, required: true, maxlength: 100 },
    postalCode: { type: String, default: null, maxlength: 20 },
    notes: { type: String, default: null, maxlength: 500 },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { _id: false },
);

/** Item snapshot — price/name frozen at purchase; later product edits never rewrite an order. */
export const orderItemSnapshotSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    /** Original client-only allowlist ID; productId above is a non-resolvable snapshot reference. */
    demoProductId: { type: String, default: null },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    unit: { type: String, required: true },
    image: { type: String, default: null },
    pricePoisha: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineSubtotalPoisha: { type: Number, required: true, min: 0 },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { _id: false },
);

/** One fulfilment group per store (decision D5); managers act on their own group (Phase 6). */
export const fulfilmentGroupSchema = new Schema(
  {
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    productIds: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
  },
  { _id: false },
);

export const orderSchema = new Schema(
  {
    /** Public display number `#FF-000001` — issued by the atomic `counters` sequence. */
    publicOrderNo: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** Client-supplied idempotency key; unique per user — retries return the same order. */
    idempotencyKey: { type: String, required: true, maxlength: 128 },
    items: { type: [orderItemSnapshotSchema], required: true },
    /** Integer poisha totals (D2); `deliveryFeePoisha` null while fees unconfigured. */
    totals: {
      type: new Schema(
        {
          subtotalPoisha: { type: Number, required: true, min: 0 },
          discountPoisha: { type: Number, required: true, min: 0 },
          deliveryFeePoisha: { type: Number, default: null, min: 0 },
          totalPoisha: { type: Number, required: true, min: 0 },
        },
        { _id: false },
      ),
      required: true,
    },
    currency: { type: String, enum: ["BDT"], default: "BDT" },
    address: { type: addressSnapshotSchema, required: true },
    /** Billing snapshot mirrors shipping in pass 1 (no separate billing form exists). */
    billingAddress: { type: addressSnapshotSchema, default: null },
    deliveryMethod: { type: String, enum: ["standard", "express"], required: true },
    paymentMethod: { type: String, enum: ["cod", "sslcommerz"], required: true },
    status: { type: String, enum: ORDER_STATUSES, required: true, index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true, default: "unpaid", index: true },
    /** Internal inventory consistency flag: reserved → committed | released (exactly-once transitions). */
    stockState: { type: String, enum: STOCK_STATES, required: true, default: "reserved" },
    couponCode: { type: String, default: null, uppercase: true },
    couponRedemptionId: { type: Schema.Types.ObjectId, ref: "CouponRedemption", default: null },
    fulfilmentGroups: { type: [fulfilmentGroupSchema], default: [] },
    /** SSLCommerz only: lazy payment-expiry deadline (no cron on Vercel — enforced on read/initiate/IPN). */
    paymentExpiresAt: { type: Date, default: null },
    /** One active hosted-checkout attempt at a time; cleared on terminal transition. */
    activePaymentAttemptId: { type: Schema.Types.ObjectId, ref: "Payment", default: null },
    /** True when at least one allowlisted demo line is present. */
    demoCheckout: { type: Boolean, default: false },
    /** Genuine-only order totals used by reports for mixed demo/genuine checkout. */
    genuineSubtotalPoisha: { type: Number, default: null, min: 0 },
    genuineTotalPoisha: { type: Number, default: null, min: 0 },
    isTestData: { type: Boolean, default: false },
    seedBatchId: { type: String, default: null },
    placedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ "fulfilmentGroups.storeId": 1 });
orderSchema.index({ "fulfilmentGroups.storeId": 1, createdAt: -1 });

export type OrderDoc = InferSchemaType<typeof orderSchema>;

export function getOrderModel() {
  return getModel<OrderDoc>("Order", (conn) => conn.model<OrderDoc>("Order", orderSchema));
}

/**
 * Atomic public-number sequences (`counters`) — never `count()+1`.
 * Increments inside the placement transaction; aborts burn a number (gaps are fine).
 */
export const counterSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, index: true },
    seq: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true },
);

export type CounterDoc = InferSchemaType<typeof counterSchema>;

export function getCounterModel() {
  return getModel<CounterDoc>("Counter", (conn) => conn.model<CounterDoc>("Counter", counterSchema));
}
