export interface SeedTarget {
  nodeEnv: string;
  databaseName: string;
  configuredDatabaseName?: string;
  mongoUri: string;
  confirmedTarget?: string;
  allowProduction?: boolean;
}

const SAFE_DATABASE_NAME = /^freshfly_(?:dev|test|sandbox)$/i;
const SAFE_ERROR =
  "unsafe or unconfirmed seed target; use a confirmed non-production FreshFly database, or require --allow-production plus exact freshfly@<host> confirmation";

/**
 * Fail closed before any model access. The confirmation binds an apply run to
 * the exact database and URI authority without printing the URI or credentials.
 */
export function assertSafeSeedTarget(target: SeedTarget): void {
  const isProduction = target.nodeEnv === "production";
  const databaseAllowed = isProduction
    ? target.allowProduction === true && target.databaseName === "freshfly"
    : ["development", "test"].includes(target.nodeEnv) &&
      SAFE_DATABASE_NAME.test(target.databaseName);
  if (!databaseAllowed || target.configuredDatabaseName?.trim() !== target.databaseName) {
    throw new Error(SAFE_ERROR);
  }

  let uri: URL;
  try {
    uri = new URL(target.mongoUri);
  } catch {
    throw new Error(SAFE_ERROR);
  }

  if (uri.protocol !== "mongodb:" && uri.protocol !== "mongodb+srv:") {
    throw new Error(SAFE_ERROR);
  }

  const hostname = uri.hostname.toLowerCase();
  const knownHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".mongodb.net");
  if (!knownHost || (isProduction && !hostname.endsWith(".mongodb.net"))) {
    throw new Error(SAFE_ERROR);
  }

  const expected = `${target.databaseName}@${uri.host.toLowerCase()}`;
  if (target.confirmedTarget !== expected) throw new Error(SAFE_ERROR);
}
