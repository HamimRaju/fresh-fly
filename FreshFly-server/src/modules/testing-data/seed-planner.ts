export interface ExistingSeedRecord {
  _id: unknown;
  isTestData?: unknown;
  seedBatchId?: unknown;
}

export interface SeedRecordPlan<T> {
  insert: T[];
  inserted: number;
  skipped: number;
  updated: 0;
}

/**
 * Plan insert-only, batch-matched writes. Missing markers and other batches
 * are treated as genuine/conflicting data and are never changed.
 */
export function classifySeedRows<T extends { _id: unknown }>(
  desired: readonly T[],
  existing: readonly ExistingSeedRecord[],
  batchId: string,
): SeedRecordPlan<T> {
  const byId = new Map(existing.map((record) => [String(record._id), record]));
  for (const record of existing) {
    if (record.isTestData !== true || record.seedBatchId !== batchId) {
      throw new Error("seed identity is occupied by a non-test or different-batch record");
    }
  }
  const insert = desired.filter((record) => !byId.has(String(record._id)));
  return {
    insert,
    inserted: insert.length,
    skipped: desired.length - insert.length,
    updated: 0,
  };
}
