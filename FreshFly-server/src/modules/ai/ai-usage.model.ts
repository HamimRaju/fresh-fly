import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

const aiUsageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    dayKey: { type: String, required: true, maxlength: 10 },
    requests: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true, collection: "ai_daily_usage", strict: true },
);

aiUsageSchema.index({ userId: 1, dayKey: 1 }, { unique: true });
aiUsageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export type AiUsageDoc = InferSchemaType<typeof aiUsageSchema>;

export function getAiUsageModel() {
  return getModel<AiUsageDoc>("AiDailyUsage", (conn) =>
    conn.model<AiUsageDoc>("AiDailyUsage", aiUsageSchema),
  );
}
