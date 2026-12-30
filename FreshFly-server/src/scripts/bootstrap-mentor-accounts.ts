/**
 * One-time, operator-only mentor evaluation account bootstrap.
 *
 * Creates exactly two accounts through Better Auth sign-up (scrypt hashing,
 * forced `customer` role at creation), then promotes them through the
 * trusted server-side writers only:
 *   - Admin         -> role `admin`        (assignUserRole)
 *   - Store Manager -> role `store_manager` + storeId (assignUserRole),
 *                      then store.managerId via the existing transactional
 *                      adminUpdateStore path, acting as the new admin.
 *
 * Safety properties:
 * - No public endpoint, no hardcoded/default credentials. Both passwords
 *   and the target store id come from one-run server-side environment
 *   (MENTOR_ADMIN_PASSWORD / MENTOR_MANAGER_PASSWORD / MENTOR_STORE_ID,
 *   plus MENTOR_EVALUATION_CONFIRM=CREATE_MENTOR_ACCOUNTS). Never committed,
 *   never set in deployed runtime env, never logged.
 * - Full preflight before any write (mentor-evaluation-guard.ts): refuses
 *   if either mentor account already exists (no duplicates, no password
 *   overwrites — so a re-run after success is refused and the mechanism
 *   is disabled), if the store is missing, or if it already has a manager.
 *   Public registration can never create these roles (auth.ts forces
 *   `customer`; role/storeId are `input: false`).
 * - Unset/remove all MENTOR_* variables immediately after a successful run.
 *
 * Run manually against the intended database (see
 * docs/MENTOR_EVALUATION_ACCOUNT_SETUP.md). This script is never invoked
 * by deployment; Vercel/local `.env` presence is neither assumed nor used
 * beyond normal server env loading.
 */
import { auth } from "../integrations/better-auth/auth.js";
import { env } from "../config/env.js";
import {
  assignUserRole,
  findUserByEmail,
} from "../integrations/better-auth/role-assignment.js";
import { adminUpdateStore } from "../modules/stores/stores.service.js";
import { getStoreModel } from "../modules/stores/stores.model.js";
import { closeDatabase } from "../config/db.js";
import {
  evaluateMentorBootstrap,
  MENTOR_ADMIN_EMAIL,
  MENTOR_MANAGER_EMAIL,
} from "./mentor-evaluation-guard.js";

export { evaluateMentorBootstrap } from "./mentor-evaluation-guard.js";
export type { MentorBootstrapDecision, MentorBootstrapInput } from "./mentor-evaluation-guard.js";

async function createAccount(email: string, password: string, name: string): Promise<string> {
  const created = await auth.api.signUpEmail({ body: { email, password, name } });
  const user = (await findUserByEmail(email)) ?? created?.user;
  if (!user) throw new Error("Account creation failed");
  return String((user as { _id?: unknown; id?: unknown })._id ?? (user as { id: unknown }).id);
}

async function main(): Promise<void> {
  const storeId = env.MENTOR_STORE_ID?.trim();
  const [existingAdmin, existingManager] = await Promise.all([
    findUserByEmail(MENTOR_ADMIN_EMAIL),
    findUserByEmail(MENTOR_MANAGER_EMAIL),
  ]);
  const store =
    storeId && /^[a-f\d]{24}$/i.test(storeId)
      ? await (await getStoreModel()).findById(storeId).lean()
      : null;

  const decision = evaluateMentorBootstrap({
    confirm: env.MENTOR_EVALUATION_CONFIRM?.trim(),
    adminPassword: env.MENTOR_ADMIN_PASSWORD,
    managerPassword: env.MENTOR_MANAGER_PASSWORD,
    storeId,
    adminExists: Boolean(existingAdmin),
    managerExists: Boolean(existingManager),
    storeExists: Boolean(store),
    storeHasManager: Boolean(store?.managerId),
  });
  if (!decision.ok) {
    console.error(`bootstrap-mentor-accounts: refused — ${decision.reason}`);
    process.exitCode = 1;
    return;
  }

  const adminUserId = await createAccount(
    MENTOR_ADMIN_EMAIL,
    env.MENTOR_ADMIN_PASSWORD as string,
    "Mentor Admin",
  );
  await assignUserRole(adminUserId, "admin", null);

  const managerUserId = await createAccount(
    MENTOR_MANAGER_EMAIL,
    env.MENTOR_MANAGER_PASSWORD as string,
    "Mentor Store Manager",
  );
  await assignUserRole(managerUserId, "store_manager", storeId as string);
  // Reuse the audited, transactional store-assignment path (both directions
  // kept consistent; refuses suspended/wrong-role/already-assigned targets).
  await adminUpdateStore(storeId as string, { managerId: managerUserId }, adminUserId);

  console.log("bootstrap-mentor-accounts: mentor admin and store manager accounts ready");
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  main()
    .catch(() => {
      // Generic failure only: never print credentials or raw errors that
      // could echo request data. Check account state before any retry —
      // preflight refuses if either account now exists (no overwrites).
      console.error("bootstrap-mentor-accounts: failed — inspect account state before retrying");
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDatabase().catch(() => undefined);
    });
}
