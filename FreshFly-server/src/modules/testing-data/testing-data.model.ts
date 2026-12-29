import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

const seedRunSchema = new Schema(
  {
    batchId: { type: String, required: true },
    isTestData: { type: Boolean, default: true },
    seedBatchId: { type: String, required: true },
    inserted: { type: Schema.Types.Mixed, required: true },
    skipped: { type: Schema.Types.Mixed, required: true },
    updated: { type: Number, required: true, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "testdataseedruns" },
);

export type TestDataSeedRunDoc = InferSchemaType<typeof seedRunSchema>;

export function getTestDataSeedRunModel() {
  return getModel<TestDataSeedRunDoc>("TestDataSeedRun", (conn) =>
    conn.model<TestDataSeedRunDoc>("TestDataSeedRun", seedRunSchema),
  );
}
