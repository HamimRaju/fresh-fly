# FreshFly — Post-Database Step 03C Report
## Profile & Address Integration

- **Date:** 2026-12-24
- **Inputs:** Step 01/02/03A/03B reports, centralized API client/endpoints, actual backend
  users/addresses routes, validators (`updateProfileSchema`, `changePasswordSchema`,
  `addressFieldsShape`/`bdPhone`), DTOs (`ProfileDto`, `AddressDto`), and authorization rules.
  No backend code was modified.
- **Scope:** Customer profile retrieval/update, password change on the profile page, and the
  address book (list/create/edit/delete/default). Checkout, orders, payment, cart, wishlist,
  admin, and store-manager were **not** modified. Full test suite was not run.

---

## 1. Integrated pages

| Surface | File(s) |
|---|---|
| Profile page (identity card, personal info, addresses, password) | `src/views/ProfilePage.tsx` rewritten on real data; section layout, modal, and toast UX preserved |
| API layer | `src/lib/profile-api.ts` (new): DTOs mirroring the server, fetchers via the centralized client, and pure payload builders (`buildProfilePatch`, `buildCreateAddressBody`, `buildUpdateAddressBody`, strict BD-phone helper) |

Mock removed from the profile page: the hard-coded "Alex Morgan" profile, `DEFAULT_ADDRESSES`
seed data and `addr-home` default, local-only save/password/address mutations, the demo
account-deletion action, invented DOB/gender fields, hard-coded "Member since January 2026" /
"Last updated 14 Dec 2026", and the spaced example phone that the server regex rejects.

## 2. Actual API endpoints used

Verified against `users.routes.ts`, `addresses.routes.ts`, validators, and services:

| Endpoint | Used for | Contract notes |
|---|---|---|
| `GET /api/v1/users/me` | Profile load | Returns `ProfileDto` (id, email, name, phone, image, emailVerified, role, storeId, timestamps) |
| `PATCH /api/v1/users/me` | Profile save | **Strict**: only `name`, `phone` (server BD regex or `null` to clear), `image` (URL or `null`). Builder emits only changed allowed fields and never email/role/storeId — those would 400. Empty patch short-circuits client-side ("No changes to save.") |
| `POST /api/v1/users/me/password` | Password change form | `{ currentPassword, newPassword }`, 8–128 chars, must differ; other sessions revoked server-side. Rate-limited server-side (10/15 min/IP) |
| `GET /api/v1/users/me/addresses` | Address list | Customer-only; default-first saved order |
| `POST /api/v1/users/me/addresses` | Create (modal) | Full server shape incl. optional `label`, `isDefault`; first address auto-defaults server-side; max 10 per customer (409 surfaced) |
| `PATCH /api/v1/users/me/addresses/:id` | Edit (modal) | Partial; `isDefault` deliberately never sent (server schema rejects it) |
| `DELETE /api/v1/users/me/addresses/:id` | Delete (confirm modal) | Server promotes a new default when needed; list is refetched |
| `POST /api/v1/users/me/addresses/:id/default` | "Set as Default" | Dedicated action, idempotent |

Field mapping: recipient name → `name`, delivery instructions → `notes`, city select → `city`.
The old mock-only fields (`division`, `district`) have no server counterpart and were dropped;
`apartment` and `notes` inputs were added to the modal because the server shape supports them.
Phone handling uses the **exact server regex** `^(\+880|0)1[3-9]\d{8}$` after stripping
spaces/dashes (the old client helper also accepted `880…` without `+`, which the server rejects).
Client validation mirrors server limits (name ≤100, postal ≤20 optional, password 8–128 and
different-from-current); postal code is no longer forced to 4 digits, and area is optional,
matching the server schema.

## 3. Authorization behavior

- All routes act on the **session user only** (no id in any path); the client sends no ids or
  role claims. Anonymous requests get 401 from `requireAuth`; the page shows a sign-in
  `EmptyState` when there is no session (after session resolution, with skeleton loading before).
- **Addresses are customer-only** server-side (`requireCustomer` on the addresses router, plus
  per-user scoping in the service — another customer's address id is indistinguishable from
  missing → 404). The page checks the profile DTO's `role`: non-customers see their profile but
  an honest "customer accounts only" notice in the addresses section instead of calling the API.
- Profile GET/PATCH and password change are available to any signed-in role server-side
  (unchanged); suspended accounts are rejected by `requireAuth` server-side and surface as the
  load error state. Nothing personal is logged client-side; errors show server messages only.

## 4. Loading / empty / success / error handling

- **Loading:** skeleton sections while session/profile resolve.
- **Empty:** existing empty-address block preserved for customers with no addresses; sign-in
  `EmptyState` for guests.
- **Success:** toasts retained ("Changes saved.", "Address saved/updated/deleted.",
  "Default address updated.", password updated with other-sessions-revoked note); lists are
  refetched after mutations so server ordering/default invariants are authoritative.
- **Error:** profile load failure → `ErrorState` with retry; save/address/password failures show
  inline alerts (field errors for validation, server message for conflicts such as the
  10-address limit, incorrect current password, or duplicate-password rules) without losing form input.
- Buttons expose busy/disabled states during mutations.

## 5. Validation results (focused only)

| Check | Result |
|---|---|
| `npx vitest run` on `profile-api.test.ts` + `api-client.test.ts` + `cart-api.test.ts` | **25/25 passed** — strict phone regex, patch builder (changed-fields-only, never email/role), create/update body builders (update never sends `isDefault`), endpoint paths/methods/payloads via the centralized client (mocked `fetch`) |
| `npm run typecheck` | **Passed** (exit 0) |
| `npx oxlint` on touched files (`profile-api.ts`, `ProfilePage.tsx`, test) | **Passed** (exit 0) |
| `npm run build` | **Passed** |

Not verified live: no browser↔backend runtime was exercised (tests mock `fetch`); a manual smoke
test (edit profile, add/edit/delete/default address, wrong-current-password) against a running
backend is recommended.

## 6. Remaining issues

1. **Account Preferences section has no backend endpoint** — notification/language toggles remain
   local-only UI state (preserved layout, clearly the only remaining mock on this page). The demo
   account-deletion action was removed rather than left misleading; a real deletion flow needs a
   backend endpoint decision.
2. **Email change is unsupported server-side** (strict schema rejects `email` until a verified
   change-email flow exists) — the email field is display-only with explanatory hint text.
3. **Checkout still uses its own mock saved address** (`SAVED_ADDRESS` in `customer-data.ts`,
   untouched per scope): real address-book entries will be available to checkout only when the
   checkout step consumes `GET /users/me/addresses` / `addressId` (the server checkout schema
   already accepts `addressId`).
4. **Dashboard overview not wired** — `GET /users/me/overview` exists but the customer dashboard
   still shows mock orders; out of this step's scope.
5. Role nuance (documented, no backend change made): profile/password routes accept any signed-in
   role while addresses/overview are customer-only — the UI mirrors this exactly.

---

**Step 03C status: complete.** Profile retrieval/update, password change, and the full address
book (including default selection) run on the real `/api/v1/users/me*` endpoints through the
centralized client; stopped here without starting the next step.
