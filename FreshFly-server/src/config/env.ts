import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseDotenv } from "dotenv";
import { z } from "zod";

const optionalNonBlankString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

// Load FreshFly-server/.env[.local] regardless of the process cwd (the server
// may be launched from the repo root, VS Code, or a host runner). Precedence:
// real process env > .env.local (non-blank) > .env. A blank entry in
// .env.local must never shadow a real value from .env — that exact failure
// left SSLCommerz "not configured" at checkout. Neither file is committed.
export function loadServerEnvFiles(
  rootDir: string = resolve(dirname(fileURLToPath(import.meta.url)), "../.."),
  target: NodeJS.ProcessEnv = process.env,
): void {
  const fromProcess = new Set(Object.keys(target));
  for (const name of [".env", ".env.local"]) {
    const path = resolve(rootDir, name);
    if (!existsSync(path)) continue;
    const parsed = parseDotenv(readFileSync(path));
    for (const [key, value] of Object.entries(parsed)) {
      if (fromProcess.has(key)) continue;
      if (value.trim() === "" && target[key]?.trim()) continue;
      target[key] = value;
    }
  }
}

loadServerEnvFiles();

/**
 * Single validated source of truth for server environment variables.
 * Fails fast at startup with field names only — never logs values.
 *
 * Required variables preserve the original Step-01 scaffold contract.
 * Integration secrets (Google/mail/SSLCommerz/Gemini/storage) are
 * optional here and become required by their owning phase — this keeps
 * existing deployments working while the variables are provisioned.
 */
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB_NAME: z.string().min(1).default("freshfly"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  // Trailing slashes are stripped: `Origin` headers never carry one, and a
  // stray slash (e.g. CLIENT_URL=https://app.example/) would make the
  // trusted-origin comparison miss.
  BETTER_AUTH_URL: z.url().transform((v) => v.replace(/\/+$/, "")),
  CLIENT_URL: z.url().transform((v) => v.replace(/\/+$/, "")),
  /** Public base URL of this server (IPN callbacks, links). Optional until payments phase. */
  SERVER_URL: z.url().transform((v) => v.replace(/\/+$/, "")).optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug"]).default("info"),
  // Future integration credentials — server-only, never exposed to the client.
  // Empty strings (blank lines in .env) count as unset.
  GOOGLE_CLIENT_ID: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().min(1).optional(),
  ),
  GOOGLE_CLIENT_SECRET: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().min(1).optional(),
  ),
  MAIL_PROVIDER: z.string().optional(),
  MAIL_API_KEY: z.string().optional(),
  SSLCOMMERZ_STORE_ID: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().min(1).optional(),
  ),
  SSLCOMMERZ_STORE_PASSWORD: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().min(1).optional(),
  ),
  /** Defaults to sandbox; this implementation fails closed instead of supporting live mode. */
  SSLCOMMERZ_SANDBOX: z.enum(["true", "false"]).default("true"),
  /** Unpaid SSLCommerz order payment window in minutes (Phase 4 lazy expiry). */
  ORDER_PAYMENT_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(24 * 60).default(30),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/).default("gemini-2.5-flash"),
  // Operator-only admin bootstrap (scripts/bootstrap-admin.ts). No defaults:
  // supplying both is a deliberate, one-time operator action. Never set in
  // deployed runtime env; never logged.
  /** Comma-separated delivery coverage areas (Phase 2). Empty = not configured (fail-closed). */
  DELIVERY_COVERAGE_AREAS: z.string().optional(),
  // Optional delivery fees in poisha (Phase 3 pricing). Unset = unconfigured:
  // pricing reports `null` fee rather than inventing one (fees unconfirmed).
  DELIVERY_FEE_STANDARD_POISHA: z.coerce.number().int().min(0).optional(),
  DELIVERY_FEE_EXPRESS_POISHA: z.coerce.number().int().min(0).optional(),
  ADMIN_BOOTSTRAP_EMAIL: z.string().optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().optional(),
  // One-time mentor-evaluation bootstrap (scripts/bootstrap-mentor-accounts.ts).
  // Same rules as ADMIN_BOOTSTRAP_*: one run only, never committed, never set
  // in deployed runtime env, never logged. Passwords are hashed by Better
  // Auth at sign-up; plaintext exists only in this transient process env.
  MENTOR_ADMIN_PASSWORD: z.string().optional(),
  MENTOR_MANAGER_PASSWORD: z.string().optional(),
  MENTOR_STORE_ID: z.string().optional(),
  MENTOR_EVALUATION_CONFIRM: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
  // Cloudinary credentials are server-only. Blank values count as unset.
  CLOUDINARY_CLOUD_NAME: optionalNonBlankString,
  CLOUDINARY_API_KEY: optionalNonBlankString,
  CLOUDINARY_API_SECRET: optionalNonBlankString,
}).superRefine((v, ctx) => {
  // Google OAuth is only usable as a pair: a half-configured provider must
  // fail fast (naming the fields) instead of silently staying disabled.
  if (Boolean(v.GOOGLE_CLIENT_ID) !== Boolean(v.GOOGLE_CLIENT_SECRET)) {
    ctx.addIssue({
      code: "custom",
      path: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      message: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together",
    });
  }
  // SSLCommerz credentials are likewise a pair (payments phase): half-configured
  // must fail fast by field name rather than failing obscurely at checkout.
  if (Boolean(v.SSLCOMMERZ_STORE_ID) !== Boolean(v.SSLCOMMERZ_STORE_PASSWORD)) {
    ctx.addIssue({
      code: "custom",
      path: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
      message: "SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be set together",
    });
  }

  const cloudinaryFields = [
    ["CLOUDINARY_CLOUD_NAME", v.CLOUDINARY_CLOUD_NAME],
    ["CLOUDINARY_API_KEY", v.CLOUDINARY_API_KEY],
    ["CLOUDINARY_API_SECRET", v.CLOUDINARY_API_SECRET],
  ] as const;
  if (cloudinaryFields.some(([, value]) => Boolean(value))) {
    for (const [field, value] of cloudinaryFields) {
      if (!value) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message:
            "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be set together",
        });
      }
    }
  }
});

export type Env = z.infer<typeof envSchema>;

/** Parse/validate an env source. Exported for tests; throws field names only. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".") || "(root)").join(", ");
    throw new Error(`Invalid server environment variables: ${fields}`);
  }
  return parsed.data;
}

export const env: Env = parseEnv(process.env);

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
