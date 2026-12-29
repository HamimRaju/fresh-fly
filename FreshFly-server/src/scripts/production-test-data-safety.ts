import { assertSafeSeedTarget } from "./seed-safety.js";

export interface TestSeedOptions {
  apply: boolean;
  confirmProductionTestData: boolean;
  confirmTarget?: string;
}

export interface TestSeedTarget {
  nodeEnv: string;
  databaseName: string;
  configuredDatabaseName?: string;
  mongoUri: string;
}

const SAFE_NON_PRODUCTION_DATABASE = /^freshfly_(?:dev|test|sandbox)$/i;

export function parseTestSeedOptions(args: string[]): TestSeedOptions | null {
  let apply = false;
  let dryRun = false;
  let confirmProductionTestData = false;
  let confirmTarget: string | undefined;
  for (const arg of args) {
    if (arg === "--apply" && !apply) apply = true;
    else if (arg === "--dry-run" && !dryRun) dryRun = true;
    else if (arg === "--confirm-production-test-data" && !confirmProductionTestData) {
      confirmProductionTestData = true;
    } else if (arg.startsWith("--confirm-target=") && confirmTarget === undefined) {
      confirmTarget = arg.slice("--confirm-target=".length);
      if (!confirmTarget) return null;
    } else return null;
  }
  if (apply && dryRun) return null;
  if (!apply && (confirmProductionTestData || confirmTarget !== undefined)) return null;
  return {
    apply,
    confirmProductionTestData,
    ...(confirmTarget ? { confirmTarget } : {}),
  };
}

function assertRecognizedReadTarget(target: TestSeedTarget): URL {
  if (target.configuredDatabaseName?.trim() !== target.databaseName) {
    throw new Error("seed target is not explicitly configured");
  }
  let uri: URL;
  try {
    uri = new URL(target.mongoUri);
  } catch {
    throw new Error("seed target is not recognized");
  }
  if (uri.protocol !== "mongodb:" && uri.protocol !== "mongodb+srv:") {
    throw new Error("seed target is not recognized");
  }
  const host = uri.hostname.toLowerCase();
  if (
    host !== "localhost" &&
    host !== "127.0.0.1" &&
    host !== "[::1]" &&
    !host.endsWith(".mongodb.net")
  ) {
    throw new Error("seed target is not recognized");
  }
  return uri;
}

/**
 * Validate environment and confirmation before opening a database connection.
 * Dry-run performs only reads; apply additionally uses the existing exact
 * database/host confirmation guard.
 */
export function assertTestSeedTarget(options: TestSeedOptions, target: TestSeedTarget): void {
  const uri = assertRecognizedReadTarget(target);
  if (target.nodeEnv === "production") {
    if (target.databaseName !== "freshfly" || !uri.hostname.toLowerCase().endsWith(".mongodb.net")) {
      throw new Error("production test-data target is not recognized");
    }
    if (!options.apply) return;
    if (!options.confirmProductionTestData) {
      throw new Error("production apply requires --confirm-production-test-data");
    }
  } else {
    if (!["development", "test"].includes(target.nodeEnv)) {
      throw new Error("NODE_ENV is not allowed for test-data seeding");
    }
    if (!SAFE_NON_PRODUCTION_DATABASE.test(target.databaseName)) {
      throw new Error("non-production test-data target is not recognized");
    }
    if (options.confirmProductionTestData) {
      throw new Error("production confirmation cannot be used outside production");
    }
    if (!options.apply) return;
  }

  assertSafeSeedTarget({
    nodeEnv: target.nodeEnv,
    databaseName: target.databaseName,
    configuredDatabaseName: target.configuredDatabaseName,
    mongoUri: target.mongoUri,
    confirmedTarget: options.confirmTarget,
    allowProduction: target.nodeEnv === "production" && options.confirmProductionTestData,
  });
}
