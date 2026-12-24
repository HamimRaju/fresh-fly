/** Banner variants from the Authentication UI States spec (section D). */
export type AuthBannerVariant = "success" | "error" | "warning" | "info";

export interface AuthBanner {
  variant: AuthBannerVariant;
  /** e.g. "Invalid credentials:" — rendered bold before the message. */
  title?: string;
  message: string;
  /** Material icon name; defaults per variant. */
  icon?: string;
  /** When set, the banner shows a Retry action (network-error state). */
  onRetry?: () => void;
}

export function bannerIcon(banner: AuthBanner): string {
  if (banner.icon) return banner.icon;
  switch (banner.variant) {
    case "success":
      return "check_circle";
    case "warning":
      return "warning";
    case "info":
      return "info";
    case "error":
      return "error";
  }
}

interface AuthClientError {
  status?: number;
  statusText?: string;
  message?: string;
}

/**
 * Map a Better Auth client error to the spec's restrained feedback copy:
 * generic credential errors (never leak which field failed), duplicate-email,
 * and a retryable network banner.
 */
export function authErrorBanner(
  error: AuthClientError | null | undefined,
  fallback: AuthBanner,
): AuthBanner {
  if (!error) return fallback;
  const message = `${error.statusText ?? ""} ${error.message ?? ""}`.toLowerCase();
  const isNetwork =
    error.status === 0 ||
    error.status === undefined ||
    message.includes("fetch") ||
    message.includes("network");
  if (isNetwork) {
    return {
      variant: "error",
      icon: "wifi_off",
      title: "Network error:",
      // A thrown fetch almost always means the API server itself is
      // unreachable (not started on :4000, or wrong NEXT_PUBLIC_API_BASE_URL),
      // not the user's internet connection.
      message: "Could not reach the server. Make sure the API is running, then retry.",
    };
  }
  if (error.status === 401 || error.status === 403) {
    return {
      variant: "error",
      title: "Invalid credentials:",
      message: "Email or password is incorrect.",
    };
  }
  if (
    error.status === 409 ||
    error.status === 422 ||
    message.includes("already") ||
    message.includes("exists")
  ) {
    return {
      variant: "error",
      title: "Email registered:",
      message: "An account with this email already exists.",
    };
  }
  return fallback;
}
