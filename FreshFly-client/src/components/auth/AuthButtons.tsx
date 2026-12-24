import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";

/**
 * PrimaryButton / SecondaryButton / GoogleAuthButton states from the
 * Authentication UI States spec (section C): consistent 44px height.
 * The generic ui/Button is not reused here because its primary variant is
 * inverted (deep-forest default / brand hover) vs. the auth screens
 * (primary default / deep-forest hover).
 */

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** When true: spinner + this label (e.g. "Signing in..."), button disabled. */
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

export function AuthPrimaryButton({
  loading = false,
  loadingLabel,
  className,
  children,
  disabled,
  type = "submit",
  ...rest
}: PrimaryButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "w-full h-11 rounded-md bg-primary text-on-primary hover:bg-deep-forest-green active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-colors duration-state-change flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className,
      )}
      {...rest}
    >
      {loading && <Icon name="progress_activity" className="text-title-md spin-icon" />}
      <span className="font-label text-label-lg">{loading ? (loadingLabel ?? children) : children}</span>
    </button>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"></path>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"></path>
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"></path>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"></path>
    </svg>
  );
}

interface GoogleAuthButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** When true: spinner + "Connecting...", button disabled. */
  connecting?: boolean;
}

export function GoogleAuthButton({ connecting = false, className, disabled, type = "button", ...rest }: GoogleAuthButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || connecting}
      aria-busy={connecting || undefined}
      className={cx(
        "w-full h-11 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface hover:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-colors duration-state-change flex items-center justify-center gap-2.5",
        className,
      )}
      {...rest}
    >
      {connecting ? (
        <Icon name="progress_activity" className="text-title-md spin-icon" />
      ) : (
        <GoogleMark />
      )}
      <span>{connecting ? "Connecting..." : "Continue with Google"}</span>
    </button>
  );
}

/** Restrained OR divider between password and Google actions. */
export function AuthDivider() {
  return (
    <div className="relative flex items-center" aria-hidden="true">
      <div className="flex-1 border-t border-outline-variant"></div>
      <span className="px-3 font-label text-label-sm uppercase tracking-wider text-on-surface-variant bg-surface-container-low">
        OR
      </span>
      <div className="flex-1 border-t border-outline-variant"></div>
    </div>
  );
}
