import { MongoClient, type Db } from "mongodb";
import mongoose, { type Connection } from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

/**
 * Database connections (Step 02 spike outcome — see
 * docs/DATABASE_CONNECTION_STRATEGY.md):
 *
 * - Official driver `mongoClient` (existing scaffold, unchanged): used by
 *   the Better Auth MongoDB adapter, which requires a driver Db/client.
 * - Mongoose: a lazily-created, cached singleton connection for future
 *   domain models. The connection object is cached on `globalThis` so
 *   warm serverless invocations / HMR reuse one connection instead of
 *   leaking connections per reload.
 * - Both target the same Atlas database. Two pools to one Atlas cluster
 *   is the documented trade-off of the spike (sharing one driver client
 *   between adapter + Mongoose is revisited only if pool pressure appears).
 *
 * Neither connection is opened at import time: the driver connects lazily
 * on first operation, Mongoose connects on first `connectMongoose()` call.
 * This keeps `app.ts` importable (and health-checkable) without a DB.
 */
export const mongoClient = new MongoClient(env.MONGODB_URI, {
  // Small pools suit serverless: many warm instances × pool size adds up at Atlas.
  maxPoolSize: 10,
});

export function getDb(): Db {
  return mongoClient.db(env.MONGODB_DB_NAME);
}

interface MongooseCache {
  connection: Connection | null;
  promise: Promise<Connection> | null;
}

const globalForMongoose = globalThis as typeof globalThis & {
  __freshflyMongoose?: MongooseCache;
};

function cache(): MongooseCache {
  globalForMongoose.__freshflyMongoose ??= { connection: null, promise: null };
  return globalForMongoose.__freshflyMongoose;
}

/** Create (once) and connect the cached Mongoose connection. */
export function connectMongoose(options: { autoIndex?: boolean } = {}): Promise<Connection> {
  const c = cache();
  if (c.connection && c.connection.readyState === 1) return Promise.resolve(c.connection);
  if (!c.promise) {
    const connection = mongoose.createConnection(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10_000,
      // Production indexes are applied only by an explicit, reviewed migration.
      autoIndex: options.autoIndex ?? env.NODE_ENV !== "production",
    });
    c.connection = connection;
    c.promise = connection
      .asPromise()
      .then(() => connection)
      .catch((err: unknown) => {
        // Reset so a later call can retry instead of caching a failure.
        c.promise = null;
        c.connection = null;
        throw err;
      });
  }
  return c.promise;
}

/** The cached Mongoose connection if created (does not connect). */
export function getMongooseConnection(): Connection | null {
  return cache().connection;
}

export interface DatabaseStatus {
  driverPingOk: boolean;
  mongooseReadyState: number | null;
}

/**
 * Best-effort connectivity probe for /health/database.
 * Sends a driver `ping` (bounded by serverSelectionTimeout) and reports
 * Mongoose readiness without exposing URIs, hosts or errors verbatim.
 * Never throws.
 */
export async function getDatabaseStatus(timeoutMs = 5_000): Promise<DatabaseStatus> {
  let driverPingOk = false;
  try {
    await Promise.race([
      mongoClient.db(env.MONGODB_DB_NAME).command({ ping: 1 }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("ping timeout")), timeoutMs),
      ),
    ]);
    driverPingOk = true;
  } catch {
    driverPingOk = false;
  }
  return {
    driverPingOk,
    mongooseReadyState: cache().connection?.readyState ?? null,
  };
}

/** Close both connections. Used by tests and graceful shutdown. */
export async function closeDatabase(): Promise<void> {
  const c = cache();
  const connection = c.connection;
  c.connection = null;
  c.promise = null;
  await Promise.allSettled([
    connection ? connection.close() : Promise.resolve(),
    mongoClient.close(true).catch(() => undefined),
  ]);
  logger.info("database connections closed");
}
