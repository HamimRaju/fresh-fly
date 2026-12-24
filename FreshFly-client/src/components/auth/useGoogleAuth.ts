"use client";

import { useState } from "react";
import { signIn } from "../../lib/auth-client";
import type { AuthBanner } from "../../lib/auth-errors";

/**
 * Google OAuth via Better Auth (`signIn.social`).
 *
 * callbackURL must be ABSOLUTE (this client's origin + path): Better Auth
 * stores it in the OAuth state and, after Google redirects back to the
 * *backend* callback, redirects the browser to it verbatim. A relative "/"
 * would land on the backend origin (404), not on this app.
 *
 * On error we surface the server's real message when it has one (provider
 * not configured, invalid origin, ...) instead of claiming Google is
 * unavailable; a thrown fetch error is the network state.
 */
export function useGoogleAuth(callbackURL: string) {
  const [connecting, setConnecting] = useState(false);

  async function startGoogleSignIn(): Promise<AuthBanner | null> {
    setConnecting(true);
    try {
      const origin = window.location.origin;
      const absoluteCallback = new URL(safeCallbackUrl(callbackURL), origin).toString();
      const { error } = await signIn.social({
        provider: "google",
        callbackURL: absoluteCallback,
        errorCallbackURL: `${origin}/login?reason=google-error`,
      });
      if (error) {
        return {
          variant: "warning",
          title: "Google sign-in unavailable:",
          message:
            error.message?.trim() ||
            "Google sign-in could not be started. Please use your email instead.",
        };
      }
      // Success: the browser is redirecting to Google; leave `connecting` set.
      return null;
    } catch {
      setConnecting(false);
      return {
        variant: "error",
        icon: "wifi_off",
        title: "Network error:",
        message: "Could not reach the server. Make sure the API is running, then retry.",
      };
    }
  }

  return { connecting, startGoogleSignIn };
}

/** Only allow same-site relative redirect targets (open-redirect guard). */
export function safeCallbackUrl(candidate: string | undefined): string {
  if (candidate && candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }
  return "/";
}
