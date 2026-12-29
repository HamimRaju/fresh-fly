/**
 * Internal marker used only by trusted server code and operator seed tooling.
 * Legacy records without this field remain genuine.
 */
export const TEST_DATA_BATCH_ID = "freshfly-production-test-v1";
export const GENUINE_DATA_FILTER = { isTestData: { $ne: true } } as const;

export function isTestDataRecord(record: { isTestData?: unknown } | null | undefined): boolean {
  return record?.isTestData === true;
}
