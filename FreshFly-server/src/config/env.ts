import { config } from "dotenv";
import { z } from "zod";

// `.env.local` (machine-local overrides, e.g. localhost URLs for dev) wins
// over the committed-shape `.env`; neither file is committed (see .gitignore).
config({ path: [".env.local", ".env"] });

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
  SSLCOMMERZ_SANDBOX: z.enum(["true", "false"]).default("false"),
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
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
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
