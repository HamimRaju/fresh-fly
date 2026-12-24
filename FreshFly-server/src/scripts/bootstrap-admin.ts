/**
 * Operator-only admin bootstrap (Step 03 Phase 1, requirement E).
 *
 * Run directly by a trusted operator with shell + database access:
 *   ADMIN_BOOTSTRAP_EMAIL=you@example.com ADMIN_BOOTSTRAP_PASSWORD=<strong> \
 *     npm run bootstrap:admin
 *
 * Safety properties:
 * - No public endpoint, no hardcoded/default credentials: both values must
 *   be supplied in the environment for this one run (never committed).
 * - Refuses to run when the email/password are missing or too weak.
 * - Refuses to run when ANY admin already exists — repeated bootstrap can
 *   never create a second admin or overwrite credentials.
 * - Creates the account through Better Auth sign-up (scrypt hash, forced
 *   `customer` role), then promotes via the trusted driver-level assignment
 *   in role-assignment.ts. If the account already exists (as customer), it
 *   is promoted without touching its password.
 * Remove/unset ADMIN_BOOTSTRAP_* from the environment after bootstrapping.
 * See docs/AUTHENTICATION_ENVIRONMENT_SETUP.md.
 */
import { auth } from "../integrations/better-auth/auth.js";
import { env } from "../config/env.js";
import {
  assignUserRole,
  findUserByEmail,
  hasAdminUser,
} from "../integrations/better-auth/role-assignment.js";
import { closeDatabase } from "../config/db.js";
import { evaluateBootstrap } from "./bootstrap-guard.js";

export { evaluateBootstrap, MIN_BOOTSTRAP_PASSWORD_LENGTH } from "./bootstrap-guard.js";
export type { BootstrapDecision } from "./bootstrap-guard.js";

async function main(): Promise<void> {
  const email = env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_BOOTSTRAP_PASSWORD;

  const alreadyAdmin = await hasAdminUser().catch(() => false);
  const decision = evaluateBootstrap({ hasAdmin: alreadyAdmin, email, password });
  if (!decision.ok) {
    console.error(`bootstrap-admin: refused — ${decision.reason}`);
    process.exitCode = 1;
    return;
  }

  let user = await findUserByEmail(email as string);
  if (!user) {
    const created = await auth.api.signUpEmail({
      body: { email: email as string, password: password as string, name: "Admin" },
    });
    user = await findUserByEmail(email as string);
    if (!user && created?.user) {
      user = await findUserByEmail(String((created.user as { email: string }).email));
    }
  }
  if (!user) {
    console.error("bootstrap-admin: failed — could not create or load the admin user");
    process.exitCode = 1;
    return;
  }

  await assignUserRole(String(user._id), "admin", null);
  console.log("bootstrap-admin: admin account ready");
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  main()
    .catch(() => {
      console.error("bootstrap-admin: failed");
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDatabase().catch(() => undefined);
    });
}
