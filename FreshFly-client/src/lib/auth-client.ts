import { createAuthClient } from "better-auth/react";
import { AUTH_BASE_URL } from "./api-config";

/**
 * Better Auth React client instance.
 * Docs: https://better-auth.com/docs/concepts/client
 *
 * baseURL is the backend server origin resolved once in `api-config.ts`
 * (NEXT_PUBLIC_API_BASE_URL; dev fallback http://localhost:4000; production
 * throws at startup when unset instead of silently calling this app's own
 * origin). The client appends `/api/auth`. The same origin drives the REST
 * client in `api-client.ts`, so auth cookies and API calls always target
 * the same backend.
 */
export const authClient = createAuthClient({
  baseURL: AUTH_BASE_URL,
});

export const { signIn, signUp, signOut, useSession } = authClient;
