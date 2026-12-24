import { cx } from "../../lib/cx";
import { bannerIcon, type AuthBanner } from "../../lib/auth-errors";
import { Icon } from "../ui/Icon";

/**
 * SuccessMessage / WarningMessage / ToastNotification states from the
 * Authentication UI States spec (section D): restrained semantic banners —
 * green success, red error, amber warning, neutral info.
 */

const variantClasses: Record<AuthBanner["variant"], string> = {
  success: "bg-primary-container border-primary/25",
  error: "bg-surface border-error/40",
  warning: "bg-surface border-warning/40",
  info: "bg-surface border-outline-variant shadow-sm",
};

const iconClasses: Record<AuthBanner["variant"], string> = {
  success: "text-primary",
  error: "text-error",
  warning: "text-warning",
  info: "text-on-surface-variant",
};

const titleClasses: Record<AuthBanner["variant"], string> = {
  success: "text-deep-forest-green",
  error: "text-error",
  warning: "text-on-surface",
  info: "text-on-surface",
};

interface AuthFeedbackProps {
  banner: AuthBanner;
  onDismiss?: () => void;
}

export function AuthFeedback({ banner, onDismiss }: AuthFeedbackProps) {
  const isAlert = banner.variant === "error" || banner.variant === "warning";
  return (
    <div
      role={isAlert ? "alert" : "status"}
      className={cx(
        "p-3 rounded-md border flex items-start justify-between gap-2.5",
        variantClasses[banner.variant],
      )}
    >
      <div className="flex items-center gap-2.5">
        <Icon
          name={bannerIcon(banner)}
          className={cx("text-title-md shrink-0", iconClasses[banner.variant])}
        />
        <p
          className={cx(
            "font-body text-body-sm",
            banner.variant === "success" ? "text-deep-forest-green" : "text-on-surface",
          )}
        >
          {banner.title && (
            <span className={cx("font-label text-label-md", titleClasses[banner.variant])}>
              {banner.title}{" "}
            </span>
          )}
          {banner.message}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {banner.onRetry && (
          <button
            type="button"
            onClick={banner.onRetry}
            className="font-label text-label-sm text-primary hover:text-deep-forest-green transition-colors duration-state-change"
          >
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
          >
            <Icon name="close" className="text-title-md" />
          </button>
        )}
      </div>
    </div>
  );
}
