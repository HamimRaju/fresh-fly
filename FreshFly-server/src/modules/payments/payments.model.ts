import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";
import { PAYMENT_ATTEMPT_STATUSES } from "../orders/state-machine.js";

/**
 * Append-mostly payment ledger (one row per gateway attempt). Amounts are
 * integer poisha; `tranId` binds the attempt to the gateway session.
 * Card numbers are NEVER stored — only safe audit metadata (brand, bank
 * transaction id, gateway status word).
 */
export const paymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    publicOrderNo: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** Unique transaction id sent to SSLCommerz at initiation. */
    tranId: { type: String, required: true, unique: true, index: true, maxlength: 30 },
    amountPoisha: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["BDT"], default: "BDT" },
    status: { type: String, enum: PAYMENT_ATTEMPT_STATUSES, required: true, default: "initiated", index: true },
    /** Hosted gateway page URL returned at initiation (stored so an initiated attempt can be resumed). */
    gatewayUrl: { type: String, default: null },
    valId: { type: String, default: null, index: true, sparse: true },
    bankTranId: { type: String, default: null },
    cardBrand: { type: String, default: null },
    gatewayStatus: { type: String, default: null },
    /** risk_level=1 hold: paid at gateway but awaiting manual verification (official guidance). */
    riskHold: { type: Boolean, default: false },
    initiatedAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date, default: null },
    refundRef: { type: String, default: null },
  },
  { timestamps: true },
);

paymentSchema.index({ orderId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export type PaymentDoc = InferSchemaType<typeof paymentSchema>;

export function getPaymentModel() {
  return getModel<PaymentDoc>("Payment", (conn) => conn.model<PaymentDoc>("Payment", paymentSchema));
}
