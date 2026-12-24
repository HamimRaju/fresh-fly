/**
 * Profile & address API types + pure payload builders (Step 03C).
 *
 * Mirrors the server contracts exactly:
 * - Profile (`users.validator.ts` updateProfileSchema, strict): only
 *   `name`, `phone` (BD regex or null to clear), `image` (URL or null) may be
 *   sent — identity/privileged fields (email, role, storeId, status) are
 *   REJECTED with 400, so builders below only ever emit the allowed fields
 *   and only when they actually changed.
 * - Password (`changePasswordSchema`): `{ currentPassword, newPassword }`,
 *   8–128 chars, must differ; verified/hashed by Better Auth server-side.
 * - Addresses (`addresses.validator.ts` + `address-schema.ts`): create uses
 *   the full shape plus optional `label`/`isDefault`; update is partial and
 *   deliberately has NO `isDefault` (default changes only via
 *   `POST /:id/default`). Phone must match the server BD regex exactly.
 *   Routes: profile is any-signed-in-role, addresses are customer-only and
 *   every query is scoped to the session user (other users' ids → 404).
 */

import { api } from "./api-client";
import { apiEndpoints } from "./api-endpoints";

/** Mirrors server `ProfileDto` (profile-dto.ts). Dates arrive as strings. */
export interface ProfileDto {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  emailVerified: boolean;
  role: string;
  storeId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Mirrors server `AddressDto` (addresses.service.ts). */
export interface AddressDto {
  id: string;
  label: string | null;
  name: string;
  phone: string;
  street: string;
  apartment: string | null;
  area: string | null;
  city: string;
  postalCode: string | null;
  notes: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Editable profile fields as held by the form (email is display-only). */
export interface ProfileFormValues {
  name: string;
  phone: string;
  photoUrl: string;
}

/** Address form fields in server naming (recipient name = `name`, delivery notes = `notes`). */
export interface AddressFormValues {
  label: string;
  name: string;
  phone: string;
  apartment: string;
  street: string;
  area: string;
  city: string;
  postalCode: string;
  notes: string;
}

/** Server BD phone regex, exactly as `bdPhone` in address-schema.ts (after stripping separators). */
const SERVER_BD_PHONE = /^(\+880|0)1[3-9]\d{8}$/;

export function normalizeBdPhone(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function isValidServerBdPhone(value: string): boolean {
  return SERVER_BD_PHONE.test(normalizeBdPhone(value));
}

/**
 * Build a strict-schema-safe profile PATCH body: only changed allowed fields.
 * Empty phone clears to `null`; empty photo URL clears `image` to `null`.
 * Returns null when nothing changed (server would 400 on an empty body).
 */
export function buildProfilePatch(
  current: ProfileDto,
  form: ProfileFormValues,
): { name?: string; phone?: string | null; image?: string | null } | null {
  const patch: { name?: string; phone?: string | null; image?: string | null } = {};
  const name = form.name.trim();
  if (name !== current.name) patch.name = name;
  const phone = normalizeBdPhone(form.phone);
  const currentPhone = current.phone ? normalizeBdPhone(current.phone) : "";
  if (phone !== currentPhone) patch.phone = phone || null;
  const image = form.photoUrl.trim();
  if (image !== (current.image ?? "")) patch.image = image || null;
  return Object.keys(patch).length ? patch : null;
}

/**
 * Build a create-address body in server shape. Optional fields are omitted
 * when blank (server treats them as absent/null); `isDefault` is included
 * only when requested — the first address becomes default server-side anyway.
 */
export function buildCreateAddressBody(form: AddressFormValues, makeDefault: boolean) {
  const body: Record<string, string | boolean> = {
    name: form.name.trim(),
    phone: normalizeBdPhone(form.phone),
    street: form.street.trim(),
    city: form.city.trim(),
  };
  const label = form.label.trim();
  if (label) body.label = label;
  const apartment = form.apartment.trim();
  if (apartment) body.apartment = apartment;
  const area = form.area.trim();
  if (area) body.area = area;
  const postalCode = form.postalCode.trim();
  if (postalCode) body.postalCode = postalCode;
  const notes = form.notes.trim();
  if (notes) body.notes = notes;
  if (makeDefault) body.isDefault = true;
  return body;
}

/**
 * Build an update-address body: same fields, but `isDefault` is NEVER sent
 * (the update schema rejects it — default changes go through POST /:id/default).
 */
export function buildUpdateAddressBody(form: AddressFormValues) {
  const body = buildCreateAddressBody(form, false);
  delete body.isDefault;
  return body;
}

/* ------------------------------- fetchers ------------------------------- */

export function fetchProfile(signal?: AbortSignal): Promise<ProfileDto> {
  return api.get<ProfileDto>(apiEndpoints.users.me, { signal });
}

export function updateProfile(
  patch: { name?: string; phone?: string | null; image?: string | null },
  signal?: AbortSignal,
): Promise<ProfileDto> {
  return api.patch<ProfileDto>(apiEndpoints.users.me, patch, { signal });
}

export function changePassword(
  input: { currentPassword: string; newPassword: string },
  signal?: AbortSignal,
): Promise<{ passwordChanged: boolean; otherSessionsRevoked: boolean }> {
  return api.post(apiEndpoints.users.mePassword, input, { signal });
}

export function fetchAddresses(signal?: AbortSignal): Promise<AddressDto[]> {
  return api.get<AddressDto[]>(apiEndpoints.users.addresses, { signal });
}

export function createAddress(
  body: ReturnType<typeof buildCreateAddressBody>,
  signal?: AbortSignal,
): Promise<AddressDto> {
  return api.post<AddressDto>(apiEndpoints.users.addresses, body, { signal });
}

export function updateAddress(
  id: string,
  body: ReturnType<typeof buildUpdateAddressBody>,
  signal?: AbortSignal,
): Promise<AddressDto> {
  return api.patch<AddressDto>(apiEndpoints.users.address(id), body, { signal });
}

export function deleteAddress(
  id: string,
  signal?: AbortSignal,
): Promise<{ id: string; newDefaultAddressId: string | null }> {
  return api.delete(apiEndpoints.users.address(id), { signal });
}

export function setDefaultAddress(id: string, signal?: AbortSignal): Promise<AddressDto> {
  return api.post<AddressDto>(apiEndpoints.users.addressDefault(id), undefined, { signal });
}
