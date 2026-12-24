import { env } from "../../config/env.js";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { getDeliveryConfigModel } from "./delivery-config.model.js";

export interface DeliverySettings {
  standardFeePoisha: number | null;
  expressFeePoisha: number | null;
  coverageAreas: string[];
}

function areasFromEnv(): string[] {
  return (env.DELIVERY_COVERAGE_AREAS ?? "")
    .split(",")
    .map((area) => area.trim())
    .filter(Boolean);
}

/** Persistent admin values override env defaults; null explicitly disables a fee. */
export async function getDeliverySettings(): Promise<DeliverySettings> {
  const Config = await getDeliveryConfigModel();
  const stored = await Config.findOne({ key: "delivery" }).lean();
  return {
    standardFeePoisha:
      stored && Object.hasOwn(stored, "standardFeePoisha")
        ? stored.standardFeePoisha ?? null
        : env.DELIVERY_FEE_STANDARD_POISHA ?? null,
    expressFeePoisha:
      stored && Object.hasOwn(stored, "expressFeePoisha")
        ? stored.expressFeePoisha ?? null
        : env.DELIVERY_FEE_EXPRESS_POISHA ?? null,
    coverageAreas:
      stored && Object.hasOwn(stored, "coverageAreas")
        ? stored.coverageAreas ?? []
        : areasFromEnv(),
  };
}

export async function updateDeliverySettings(
  actorId: string,
  input: Partial<DeliverySettings>,
): Promise<DeliverySettings> {
  await assertAdminActor(actorId);
  if (Object.keys(input).length === 0) throw ApiError.validation("At least one delivery setting is required");

  const Config = await getDeliveryConfigModel();
  const session = await (await connectMongoose()).startSession();
  const $set: Record<string, unknown> = {};
  const details: Record<string, string | number | boolean | null> = {};
  if (input.standardFeePoisha !== undefined) {
    $set.standardFeePoisha = input.standardFeePoisha;
    details.standardFeePoisha = input.standardFeePoisha;
  }
  if (input.expressFeePoisha !== undefined) {
    $set.expressFeePoisha = input.expressFeePoisha;
    details.expressFeePoisha = input.expressFeePoisha;
  }
  if (input.coverageAreas !== undefined) {
    const coverageAreas = [...new Set(input.coverageAreas.map((area) => area.trim()))];
    $set.coverageAreas = coverageAreas;
    details.coverageAreaCount = coverageAreas.length;
  }
  try {
    await session.withTransaction(async () => {
      await Config.updateOne(
        { key: "delivery" },
        { $set },
        { upsert: true, runValidators: true, session },
      );
      await recordAdminAction(
        actorId,
        {
          action: "delivery_config.updated",
          targetType: "delivery_config",
          targetId: "delivery",
          details,
        },
        session,
      );
    });
    return await getDeliverySettings();
  } finally {
    await session.endSession();
  }
}
