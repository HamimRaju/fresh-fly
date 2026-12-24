import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

const deliveryConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "delivery" },
    standardFeePoisha: { type: Number, min: 0, default: undefined },
    expressFeePoisha: { type: Number, min: 0, default: undefined },
    coverageAreas: { type: [String], default: undefined },
  },
  { timestamps: true, strict: true },
);

export type DeliveryConfigDoc = InferSchemaType<typeof deliveryConfigSchema>;

export function getDeliveryConfigModel() {
  return getModel<DeliveryConfigDoc>("DeliveryConfig", (conn) =>
    conn.model<DeliveryConfigDoc>("DeliveryConfig", deliveryConfigSchema),
  );
}
