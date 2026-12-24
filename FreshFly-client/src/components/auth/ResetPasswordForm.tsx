"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { validatePassword, validateConfirmPassword } from "../../lib/auth-validation";
import type { AuthBanner } from "../../lib/auth-errors";
import { Icon } from "../ui/Icon";
import { AuthFeedback } from "./AuthFeedback";
import { AuthPrimaryButton } from "./AuthButtons";
import { PasswordField } from "./FormField";

/**
 * Password-reset landing page (UI shell only).
 *
 * Better Auth sends users here as `/reset-password?token=<token>`
 * (and `?error=...` when the token is invalid/expired). Future wiring —
 * deliberately NOT called yet (no reset endpoint is live):
 *
 *   await authClient.resetPassword({ newPassword, token })
 *   // then redirect to /login
 *
 * Until the backend reset-email + token verification ships, submitting
 * only validates locally and shows an honest "not enabled yet" notice.
 */
export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const linkError = searchParams.get("error");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [banner, setBanner] = useState<AuthBanner | null>(null);

  const hasToken = token.length > 0;
  const linkInvalid = Boolean(linkError) || !hasToken;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pwError = validatePassword(password);
    const cfError = validateConfirmPassword(password, confirm);
    setPasswordError(pwError);
    setConfirmError(cfError);
    if (pwError || cfError) return;
    // TODO(phase-2): authClient.resetPassword({ newPassword: password, token })
    setBanner({
      variant: "warning",
      title: "Not enabled yet:",
      message:
        "Password reset isn't available in this preview — no password was changed. Please ask support if you are locked out.",
    });
  }

  return (
    <div className="flex items-center justify-center px-gutter-md py-gutter-xl md:py-section">
      <section
        aria-label="Reset password"
        className="w-full max-w-md bg-surface-container-low rounded-xl border border-outline-variant shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-md">
          <Link href="/" aria-label="FreshFly Home" className="shrink-0">
            <Image
              src="/images/freshfly-logo.png"
              alt="FreshFly"
              width={628}
              height={497}
              className="h-8 w-auto block object-contain"
            />
          </Link>
          <span className="font-label text-label-sm text-on-surface-variant">Account Recovery</span>
        </div>

        {banner && <AuthFeedback banner={banner} onDismiss={() => setBanner(null)} />}

        {linkInvalid ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="w-11 h-11 rounded-lg bg-primary-container/70 text-deep-forest-green flex items-center justify-center">
              <Icon name="lock_reset" className="text-headline-md" />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
                This reset link isn&apos;t valid
              </h1>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                {linkError
                  ? "This password reset link has expired or already been used. Request a new one and we'll email you a fresh link."
                  : "This page needs a reset link from your email. Request a new one and we'll send you a link to set a new password."}
              </p>
            </div>
            <Link
              href="/forgot-password"
              className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary text-on-primary hover:bg-deep-forest-green transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="font-label text-label-lg">Request a new reset link</span>
            </Link>
            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-deep-forest-green transition-colors duration-state-change"
              >
                <Icon name="arrow_back" className="text-title-md" />
                <span>Back to sign in</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <div className="w-11 h-11 rounded-lg bg-primary-container/70 text-deep-forest-green flex items-center justify-center">
              <Icon name="lock_reset" className="text-headline-md" />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
                Set a new password
              </h1>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                Choose a new password for your account. It must be at least 6 characters and include
                upper- and lowercase letters.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
              <PasswordField
                label="New password"
                name="newPassword"
                autoComplete="new-password"
                required
                placeholder="Enter a new password"
                value={password}
                error={passwordError}
                toggleLabel="new password"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setPasswordError(undefined);
                }}
              />
              <PasswordField
                label="Confirm new password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                placeholder="Repeat your new password"
                value={confirm}
                error={confirmError}
                toggleLabel="confirm password"
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setConfirmError(undefined);
                }}
              />
              <AuthPrimaryButton>Reset password</AuthPrimaryButton>
            </form>

            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-deep-forest-green transition-colors duration-state-change"
              >
                <Icon name="arrow_back" className="text-title-md" />
                <span>Back to sign in</span>
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
