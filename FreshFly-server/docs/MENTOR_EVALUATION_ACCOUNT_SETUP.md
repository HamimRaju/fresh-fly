# Mentor Evaluation Accounts — Manual Production Setup

> **Status:** procedure only. Nothing in this document was executed against
> production, no Vercel settings were changed, and no production account was
> created automatically. **No passwords appear in this document, in source
> code, or in git.** Passwords are injected once, locally, via environment
> variables at run time (see §3) and are hashed by Better Auth at sign-up.
>
> ⚠️ **Credential-hygiene blocker to resolve first:** a password for the
> admin account was pasted into chat earlier in this project. Treat it as
> compromised — do **not** reuse it. The bootstrap also enforces ≥12
> characters, which that earlier value did not meet. Before running §3,
> choose fresh, strong (≥12 chars), unique passwords for both accounts and
> supply them only through the one-run environment variables below. The
> manager password was never recorded anywhere — set it the same way.

## 1. Accounts to create

| # | Email | Role | Scope |
|---|-------|------|-------|
| 1 | `rajuadmin@gmail.com` | `admin` | Full Admin Dashboard (`/api/v1/admin/*`) |
| 2 | `rajumanager@gmail.com` | `store_manager` | Store Manager Dashboard (`/api/v1/store-manager/*`), restricted to exactly one assigned store |

Both accounts log in through the normal sign-in page/PATH
(Better Auth email/password). There are no separate login pages; the
server-side `role`/`storeId` on the user record decide access, and public
registration can never create a privileged role (`role`/`storeId` are
`input: false` and forced to `customer` by a creation hook in
`src/integrations/better-auth/auth.ts`).

## 2. Mechanism (already in this repo)

- `src/scripts/bootstrap-mentor-accounts.ts` — one-time operator script
  (`npm run bootstrap:mentor-accounts`). No HTTP endpoint.
- `src/scripts/mentor-evaluation-guard.ts` — pure preflight guard:
  requires the exact confirmation value, ≥12-char passwords, an existing
  store with **no** manager yet, and **both mentor emails absent**.
  If either account already exists it refuses and overwrites nothing —
  so a re-run after success is refused, which is how the one-time
  mechanism is disabled (plus §5 cleanup).
- Creation path per account: Better Auth `auth.api.signUpEmail`
  (scrypt password hashing, role forced to `customer`), then promotion
  through the trusted server-only writer `assignUserRole`
  (`src/integrations/better-auth/role-assignment.ts` — the only code path
  that writes `role`/`storeId`).
- Store assignment: after the manager exists with role `store_manager`,
  the script calls the existing audited, transactional
  `adminUpdateStore(storeId, { managerId }, adminUserId)`, which keeps
  `store.managerId` and the user's `storeId` consistent and refuses
  wrong-role/suspended/already-assigned targets.
- Output is generic (`mentor admin and store manager accounts ready` or a
  refusal reason). Passwords and raw errors are never printed.

## 3. Exact manual steps (production)

> **Do not assume local `.env` exists on Vercel.** The deployed backend's
> env vars live in the Vercel project settings. The script talks to
> whatever database `MONGODB_URI`/`MONGODB_DB_NAME` in its process env
> point at — so run it from a trusted terminal with the **production**
> values injected for that one run. Do not add `MENTOR_*` variables to
> Vercel's runtime env, and do not commit any env file (root `.gitignore`
> already covers `.env*` except `.env.example`).

1. **Pick the target store.** In the live site, as an existing admin (or
   via Atlas), choose one existing store with no manager assigned and
   note its 24-hex store id. The script refuses a missing store or one
   that already has a manager.
2. **Inject production env for one run.** From a trusted terminal in
   `FreshFly-server/`, obtain the production values (`MONGODB_URI`,
   `MONGODB_DB_NAME`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
   `CLIENT_URL`) from the Vercel dashboard (Project → Settings →
   Environment Variables; Production scope) or `vercel env pull` into a
   **local, uncommitted** env file in `FreshFly-server/` (the server
   loader reads that directory's `.env`/`.env.local`). Verify the values
   target production (`BETTER_AUTH_URL` = deployed backend origin)
   **without printing secret values**.
3. **Set the one-run mentor variables** in that same shell only —
   fresh passwords chosen per the warning above (§3 command below).
   Shell history can retain typed secrets: prefer a private env file
   over inline `VAR=value` prefixes, and clear history afterwards if
   your shell records it.
4. **Run:**
   ```bash
   cd FreshFly-server
   MENTOR_EVALUATION_CONFIRM=CREATE_MENTOR_ACCOUNTS \
   MENTOR_STORE_ID=<24-hex-store-id> \
   MENTOR_ADMIN_PASSWORD=<fresh-admin-password> \
   MENTOR_MANAGER_PASSWORD=<fresh-manager-password> \
     npm run bootstrap:mentor-accounts
   ```
   Expected: `bootstrap-mentor-accounts: mentor admin and store manager accounts ready`.
   A `refused — …` line means preflight failed and **nothing was
   written**; fix the stated precondition and retry.
5. **Disable immediately (§5)** and verify (§4).

**Partial-failure note:** if the run fails *after* preflight (e.g. store
assignment errors), one account may already exist. Do not retry blindly —
the guard will refuse because that email now exists. Inspect the user
record, then finish manually as an admin (Admin → Users: set the
manager's role / Admin → Stores: assign the store), or remove the partial
account in Atlas and re-run. Never overwrite an existing password.

## 4. Verification checklist (live site)

Log in via the normal `/login` page for each account, in a private
window, and confirm:

**Admin (`rajuadmin@gmail.com`)**
- [ ] Sign-in succeeds; `/admin` dashboard loads.
- [ ] `GET /api/v1/admin/users` returns 200 (session cookie auth).
- [ ] Admin → Users shows the manager account with role
      `Store Manager` and the assigned store.

**Store Manager (`rajumanager@gmail.com`)**
- [ ] Sign-in succeeds; `/store-manager` dashboard loads
      (`GET /api/v1/store-manager/dashboard` → 200, scoped to the
      assigned store only).

**Negative checks (must fail)**
- [ ] Manager session → `GET /api/v1/admin/users` → **403**.
- [ ] Manager session → another store's manager APIs/data → **403/empty**
      (manager queries are scoped to the session's `storeId` server-side).
- [ ] Admin session → manager dashboard endpoints behave per admin
      rights only where the API grants them (role guards are per-route).
- [ ] Public `/register` with an added `role: "admin"` field still
      creates a plain `customer` (privilege escalation impossible).

If any check fails, stop and inspect the `user` document's
`role`/`storeId` in Atlas before changing anything.

## 5. Disable the bootstrap after success

1. Unset/remove `MENTOR_ADMIN_PASSWORD`, `MENTOR_MANAGER_PASSWORD`,
   `MENTOR_STORE_ID`, `MENTOR_EVALUATION_CONFIRM` from the shell and
   delete any local env file created for step 3.2 (or remove just those
   keys). Confirm they were **never** added to Vercel runtime env.
2. Re-running the script now refuses at preflight because both mentor
   accounts exist — the one-time mechanism is disabled by construction.
3. Share the credentials with the mentor through a private channel
   (not git, not this repo), and advise rotating them after evaluation.

## 6. Local verification already performed (no production touched)

- `npm run typecheck` — pass.
- `npm run lint` (oxlint) — pass.
- `npm run test:unit` — 140/140 pass, including new
  `tests/unit/mentor-bootstrap-guard.test.ts` (confirmation, duplicate/
  overwrite refusal, store preconditions, password length, and
  no-password-echo in refusal reasons) and the existing
  role/authorization suites (`requireAdmin`/`requireStoreManager` gates,
  cross-store denial).
- No deployment, no Vercel change, no production account was created
  or modified as part of preparing this procedure.
