import type { Role } from "../../common/roles.js";

/**
 * Public profile shape — explicit whitelist; never password hashes/secrets.
 * Kept dependency-free (no auth/DB imports) so it is unit-testable in
 * isolation; the users service builds DTOs with it.
 */
export interface ProfileDto {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  emailVerified: boolean;
  role: Role;
  storeId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ProfileSource {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  image: string | null;
  emailVerified: boolean;
  role: Role;
  storeId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export function toProfileDto(user: ProfileSource): ProfileDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone ?? null,
    image: user.image,
    emailVerified: user.emailVerified,
    role: user.role,
    storeId: user.storeId,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
