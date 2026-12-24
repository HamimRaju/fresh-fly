import type { Connection, Model } from "mongoose";
import { connectMongoose } from "../config/db.js";

/**
 * Lazily bind a Mongoose model to the shared cached connection (Step 02
 * singleton). Models are defined once per connection; `app.ts` stays
 * importable without a database because nothing connects at import time.
 */
export async function getModel<T>(name: string, build: (conn: Connection) => Model<T>): Promise<Model<T>> {
  const conn = await connectMongoose();
  const existing = conn.models[name] as Model<T> | undefined;
  if (existing) return existing;
  return build(conn);
}

/** Escape a user string for safe use inside a RegExp (no injection). */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
