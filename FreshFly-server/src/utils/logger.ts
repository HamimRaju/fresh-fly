import { env } from "../config/env.js";

/**
 * Minimal structured (JSON-lines) logger. No extra dependency.
 * Redacts secret-bearing keys; never log values of auth/payment payloads.
 */
type Level = "fatal" | "error" | "warn" | "info" | "debug";
const ORDER: Record<Level, number> = { fatal: 0, error: 1, warn: 2, info: 3, debug: 4 };
const REDACT = /password|secret|token|authorization|cookie|api[_-]?key/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = REDACT.test(k) ? "[redacted]" : redact(v, depth + 1);
  }
  return out;
}

function emit(level: Level, message: string, meta?: Record<string, unknown>): void {
  if (ORDER[level] > ORDER[env.LOG_LEVEL]) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: redact(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error" || level === "fatal") console.error(line);
  else console.log(line);
}

export const logger = {
  fatal: (m: string, meta?: Record<string, unknown>) => emit("fatal", m, meta),
  error: (m: string, meta?: Record<string, unknown>) => emit("error", m, meta),
  warn: (m: string, meta?: Record<string, unknown>) => emit("warn", m, meta),
  info: (m: string, meta?: Record<string, unknown>) => emit("info", m, meta),
  debug: (m: string, meta?: Record<string, unknown>) => emit("debug", m, meta),
};
