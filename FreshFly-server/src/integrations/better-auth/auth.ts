import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { env, isProduction } from "../../config/env.js";
import { getDb, mongoClient } from "../../config/db.js";
import { DEFAULT_ROLE } from "../../common/roles.js";
import { PASSWORD_POLICY } from "../../common/password-policy.js";

/**
 * Better Auth server instance (Step 03 Phase 1 — core authentication).
 *
 * Google OAuth: enabled only when both GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET are set (env validation enforces the pair). The
 * redirect URI is the Better Auth convention on the backend origin,
 * `<BETTER_AUTH_URL>/api/auth/callback/google` — that exact URI must be
 * registered as an authorized redirect URI in the Google Cloud console
 * for every environment (production backend origin and, for local dev,
 * `http://localhost:4001/api/auth/callback/google` for this repository's
 * current local server override).
 *
 * Security posture:
 * - Email/password, plus Google OAuth when the paired credentials above
 *   are configured; otherwise the provider is simply not registered.
 * - Passwords hashed by Better Auth (scrypt) server-side; never handled here.
 * - Database-backed sessions (adapter `session` collection). Cookie cache is
 *   explicitly disabled so role/store changes and revocations take effect on
 *   the next request instead of after a cache TTL.
 * - Session cookie: httpOnly, SameSite=Lax, Secure whenever the deployment is
 *   production or the configured base URL is https (local http dev stays
 *   usable). Trusted origin is the single allowlisted CLIENT_URL.
 * - `role`/`storeId` are server-owned additional fields: `input: false`
 *   means Better Auth's request schemas never accept them from clients, and
 *   databaseHooks below additionally force `customer`/no store on every
 *   create and strip them from every update (defense in depth). Trusted
 *   assignment happens only via role-assignment.ts (admin/bootstrap paths).
 *
 * Docs: https://better-auth.com/docs/adapters/mongo
 *       https://better-auth.com/docs/integrations/express
 */
const secureCookies =
  isProduction || env.BETTER_AUTH_URL.startsWith("https://");

/**
 * Session cookie SameSite: the deployed client and server are different
 * subdomains of a public suffix (e.g. *.vercel.app), i.e. cross-site — a
 * `Lax` cookie is withheld on cross-site fetch/XHR, so `useSession()` after
 * a Google redirect would look signed-out in production. Cross-site cookies
 * must be `None` + `Secure`. Local dev (http://localhost) is same-site, so
 * `lax` is fine there and avoids browsers rejecting `None` without Secure.
 */
const cookieSameSite = secureCookies ? "none" : "lax";

/**
 * Trusted origins: the configured CLIENT_URL plus, outside production, the
 * local Next.js dev origin — otherwise a localhost client running against a
 * production-shaped `.env` is rejected with 403 "Invalid origin".
 */
const trustedOrigins = [
  ...new Set(
    [env.CLIENT_URL, ...(isProduction ? [] : ["http://localhost:3000"])].map((o) =>
      o.replace(/\/+$/, ""),
    ),
  ),
];

/** Backend origin (BETTER_AUTH_URL) without trailing slashes. */
const backendOrigin = env.BETTER_AUTH_URL.replace(/\/+$/, "");

/**
 * Exact Google OAuth redirect URI Better Auth will use (its default
 * callback convention on the configured backend base URL). Exported for
 * verification/documentation; register this URI in Google Cloud console.
 */
export const GOOGLE_OAUTH_REDIRECT_URI = `${backendOrigin}/api/auth/callback/google`;

const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** Whether Google OAuth is active; logged at startup with its redirect URI. */
export const isGoogleOAuthConfigured = googleConfigured;

export const auth = betterAuth({
  database: mongodbAdapter(getDb(), { client: mongoClient }),
  ...(googleConfigured
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID as string,
            clientSecret: env.GOOGLE_CLIENT_SECRET as string,
            redirectURI: GOOGLE_OAUTH_REDIRECT_URI,
          },
        },
      }
    : {}),
  ...(googleConfigured
    ? {
        // A Google sign-in whose verified email already has a local
        // email/password account links to it instead of failing with
        // "account already exists with a different provider". Google is a
        // trusted provider (verified emails), so linking is implicit.
        account: {
          accountLinking: { enabled: true, trustedProviders: ["google"] },
        },
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_POLICY.minLength,
    maxPasswordLength: PASSWORD_POLICY.maxLength,
    // Email verification delivery requires a mail provider (later phase);
    // accounts are usable immediately, per Phase 1 scope.
    requireEmailVerification: false,
  },
  session: {
    // 7 days absolute; refreshed at most once per day of use (Better Auth defaults made explicit).
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: false },
  },
  advanced: {
    useSecureCookies: secureCookies,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: cookieSameSite,
      secure: secureCookies,
      path: "/",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: DEFAULT_ROLE,
        input: false,
        returned: true,
      },
      storeId: {
        type: "string",
        required: false,
        input: false,
        returned: true,
      },
      // Profile-only (Phase 5): settable through the validated PATCH /users/me.
      // Sign-up input is discarded by the create hook below.
      phone: {
        type: "string",
        required: false,
        input: true,
        returned: true,
      },
      status: {
        type: "string",
        required: true,
        defaultValue: "active",
        input: false,
        returned: true,
      },
      // Private classification marker: never accepted from clients or returned
      // in Better Auth sessions/profile responses.
      isTestData: {
        type: "boolean",
        required: false,
        input: false,
        returned: false,
      },
      seedBatchId: {
        type: "string",
        required: false,
        input: false,
        returned: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Defense in depth on top of `input: false`: no creation path
        // (including any future provider) may self-assign a privileged role
        // or a store association.
        before: async (user) => {
          const data: Record<string, unknown> = {
            ...user,
            role: DEFAULT_ROLE,
            status: "active",
            isTestData: false,
            seedBatchId: null,
          };
          delete data.storeId;
          // Phone is accepted only via the validated profile endpoint, never at sign-up.
          // Better Auth merges this result over the input, so null must be set explicitly.
          data.phone = null;
          return { data };
        },
      },
      update: {
        // Profile updates must never change role/storeId; trusted changes go
        // through role-assignment.ts, which writes via the driver directly.
        before: async (partial) => {
          const data: Record<string, unknown> = { ...partial };
          delete data.role;
          delete data.storeId;
          delete data.status;
          delete data.isTestData;
          delete data.seedBatchId;
          return { data };
        },
      },
    },
  },
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins,
});
