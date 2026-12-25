# Cloudinary Configuration Verification

**Verification date:** 2026-12-25  
**Provider decision:** Cloudinary is the officially selected storage provider.  
**Overall status:** **PARTIAL — local configuration and validation are in place; the read-only API ping failed with HTTP 401 and upload permissions remain unverified.**

> Secret handling: values from `FreshFly-server/.env` were checked only for presence and used in-memory for the API request. No credential values, response body, or authorization header were printed or recorded. No Cloudinary assets or MongoDB records were changed; no uploads, deletes, or overwrites were attempted.

## Results

| Check | Result | Evidence |
|---|---|---|
| All three requested variables exist and are non-empty in `FreshFly-server/.env` | **PASS** | Parsed the file without displaying its contents. `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` were each present. |
| Variable spelling, duplicate declarations, and whitespace | **PASS** | Each exact variable name is declared once and parses as non-empty. In-memory checks found no leading/trailing or embedded whitespace. No values were displayed. |
| Backend dotenv loader can load all three into `process.env` | **PASS** | An isolated process using the server's `dotenv` loader and the same `.env.local` / `.env` search order confirmed presence only. `.env.local` and the invoking process environment did not override these names, so this check used the `.env` entries. |
| Validated server `env` object exposes all three Cloudinary fields | **PASS** | `FreshFly-server/src/config/env.ts` now declares all three as optional non-empty strings. The exported validated `env` object exposes them. |
| Cloudinary configuration is all-or-none | **PASS** | Environment validation accepts all three fields together or none; partial configurations fail validation. Blank values are treated as unset. |
| `.env` is ignored by Git and is not tracked | **PASS** | Root `.gitignore` ignores `.env*`; `git check-ignore` matched `FreshFly-server/.env`. Git's tracked-file lookup found no tracked `FreshFly-server/.env`. |
| Authentication test request endpoint and method | **PASS** | The one-off Node probe used `GET https://api.cloudinary.com/v1_1/{cloud_name}/ping`, matching Cloudinary's documented Admin API base URL and `GET /ping` endpoint. |
| Authentication test request credentials/mapping | **PASS** | The probe read the exact `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` names and sent `Authorization: Basic base64(API_KEY:API_SECRET)`, Cloudinary's documented Admin API authentication. There is no checked-in Cloudinary test implementation; this was a one-off read-only probe. |
| Cloudinary read-only API ping/authentication | **FAIL** | The correctly formed request returned HTTP **401**. The response body was intentionally not retained or displayed. Given the exact mapping and clean parsed values, the failure points to credential/account configuration (or an account-specific API endpoint), not a malformed request. |
| API key has upload permission for the planned workflow | **NOT VERIFIED** | Ping authentication failure does not establish key role or upload permissions. No upload test was authorized or performed. |
| Client-side Cloudinary references | **PASS** | The earlier client audit found no Cloudinary references in `FreshFly-client`. Keep the API Secret server-only. |
| Focused environment tests | **PASS** | `node --import tsx --test tests/unit/env.test.ts`: 10 passed, 0 failed. |
| Server typecheck | **PASS** | `npm run typecheck` completed successfully in `FreshFly-server`. |
| `git diff --check` | **PASS** | Completed successfully after this report update. |

## Findings

### Backend environment behavior

`FreshFly-server/src/config/env.ts` calls `dotenv.config({ path: [".env.local", ".env"] })`. The variables load into `process.env` and are now declared in the Zod environment schema. The exported validated `env` object exposes the optional non-empty strings and rejects partial configuration. This schema change does not implement Cloudinary uploads.

The focused environment tests cover the optional configuration, exported fields, blank values, and rejection of partial configurations. The server typecheck also passes.

### Ping and credential status

Cloudinary documents the Admin API base URL as `https://api.cloudinary.com/v1_1/:cloud_name/:action`; the ping action is `GET /ping`, and the Admin API uses Basic Authentication. The probe used that endpoint and sent the API key and API secret as the Basic username/password pair. It did not use an upload endpoint or change assets.

The three `.env` entries parse once each, are non-empty, and contain no whitespace; the probe referenced the exact corresponding environment-variable names. `.env.local` did not declare these variables, and the invoking process did not provide overrides. Therefore the 401 is **not explained by whitespace, variable-name mapping, or the test's endpoint/authentication construction**. It most likely indicates a credential/account configuration mismatch: for example, the key and secret do not belong together, do not match the configured cloud name/product environment, the key is inactive/rotated, or the account requires a different API base URL. The 401 alone cannot identify which one. The omission from `envSchema` affects the validated application configuration but did not cause this one-off probe's 401, because that probe read the loaded `process.env` values directly.

Re-check the values together in the Cloudinary Console for the intended product environment, and verify any account-specific region/API endpoint requirement. Do not copy credentials into chat, reports, frontend code, or command output.

### API-key permissions

Cloudinary's API-key and system-role documentation says roles are assigned to individual product-environment keys. For a server-side product-image upload workflow:

- **Master Admin** has access to all Admin and Upload API endpoints; it is sufficient but broader than necessary.
- **Least-privilege option:** use a product-environment **Media Library User** key and grant a folder role on the exact upload destination folder(s). The role alone does not grant access to assets. Cloudinary documents the folder **Contributor** role as including `add_assets` (and create-subfolder capability); this is the minimum relevant role for adding new assets to an existing folder.
- If an approved workflow must replace/update assets at an existing public ID, the folder **Editor** role adds `update_assets`. Do not grant delete permissions unless separately required and approved.
- **Viewer** and **Reports** are read-only and cannot provide the required upload/write access.

Cloudinary documents that folder roles for product-environment API keys are assigned programmatically through its Admin API `folder_operations` endpoint (all plans); the Console cannot assign folder roles directly to API keys. Have an authorized Cloudinary administrator perform and verify any role assignment. Do not use this application's upload key to administer its own permissions.

Upload permissions are **NOT VERIFIED**. The ping response does not return the key's role, and no upload test was authorized or performed. Confirm the key's assigned role and, if using a scoped Media Library User, its required folder access for the intended product/category destinations. Viewer or Reports is insufficient for uploading.

## Required actions

1. **Correct or replace the Cloudinary API credentials** and confirm that the key and matching secret belong to the intended Cloudinary account/product environment. Keep values private; do not put them in chat, reports, or source control.
2. **Confirm the API key's role and appropriate folder permissions** for the intended upload workflow. Prefer least-privilege scoped access to approved destination folders.
3. **After credential correction, retry only the read-only ping.** Confirm the key role and destination-folder permissions separately.
4. **Do not perform an upload test without separate approval.**

## References

- [Cloudinary Admin API ping](https://cloudinary.com/documentation/admin_api_ping)
- [Cloudinary API-key permissions](https://cloudinary.com/documentation/product_environment_settings#api_key_permissions)
- [Cloudinary system roles and folder roles](https://cloudinary.com/documentation/permissions_system_roles_policies)
- [Assigning folder roles to API keys](https://cloudinary.com/documentation/permissions_assign_roles_api)
- [Cloudinary authenticated uploads](https://cloudinary.com/documentation/upload_images#authenticated_requests)

**No credential values are included in this report. No Cloudinary assets, production data, or deployment settings were changed; no upload test was performed.**
