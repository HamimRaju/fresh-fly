"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { authClient } from "../../lib/auth-client";
import { validateEmail } from "../../lib/auth-validation";
import type { AuthBanner } from "../../lib/auth-errors";
import { Icon } from "../ui/Icon";
import { AuthFeedback } from "./AuthFeedback";
import { AuthPrimaryButton } from "./AuthButtons";
import { FormField } from "./FormField";

/**
 * Password recovery — converted from stitch/freshfly_forgot_password.html,
 * wired to Better Auth requestPasswordReset. Form, error-with-Retry and
 * "Check your inbox" success states (incl. 30s resend countdown) follow the
 * source screen. The reset-password landing page now exists at
 * /reset-password (UI shell); server mail sending + token verification
 * (authClient.resetPassword) are the remaining backend follow-up.
 */

const RESEND_SECONDS = 30;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [banner, setBanner] = useState<AuthBanner | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sent || countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [sent, countdown]);

  async function sendResetRequest() {
    setBanner(null);
    const nextError = validateEmail(email);
    setEmailError(nextError);
    if (nextError) return;

    setPending(true);
    try {
      const { error } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setBanner({
          variant: "error",
          message: "We couldn't send the reset link right now. Please check your connection and try again.",
          onRetry: () => void sendResetRequest(),
        });
        return;
      }
      setSent(true);
      setCountdown(RESEND_SECONDS);
    } catch {
      setBanner({
        variant: "error",
        icon: "wifi_off",
        title: "Network error:",
        message: "Check your connection.",
        onRetry: () => void sendResetRequest(),
      });
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendResetRequest();
  }

  function handleUseDifferentEmail() {
    setSent(false);
    setBanner(null);
    setEmailError(undefined);
    setCountdown(RESEND_SECONDS);
    requestAnimationFrame(() => emailRef.current?.focus());
  }

  return (
    <div className="flex items-center justify-center px-gutter-md py-gutter-xl md:py-section">
      <section
        aria-label="Password Recovery"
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

        {!sent ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="w-11 h-11 rounded-lg bg-primary-container/70 text-deep-forest-green flex items-center justify-center">
              <Icon name="lock_reset" className="text-headline-md" />
            </div>

            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
                Forgot your password?
              </h1>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                No worries. Enter the email address associated with your account and we&apos;ll send you a
                link to reset your password.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
              <FormField
                ref={emailRef}
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="Enter your email address"
                value={email}
                disabled={pending}
                error={emailError}
                onChange={(e) => setEmail(e.target.value)}
              />
              <AuthPrimaryButton loading={pending} loadingLabel="Sending...">
                Send reset link
              </AuthPrimaryButton>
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
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <div className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center">
              <Icon name="mark_email_read" className="text-headline-md" />
            </div>

            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
                Check your inbox
              </h1>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                If an account exists for this email address, you&apos;ll receive a password reset link shortly.
              </p>
            </div>

            <div className="p-3.5 rounded-md bg-surface border border-outline-variant flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-on-surface-variant">Didn&apos;t receive it?</span>
              <button
                type="button"
                disabled={countdown > 0 || pending}
                onClick={() => void sendResetRequest()}
                className="font-label text-label-md text-primary disabled:text-on-surface-variant tabular-nums transition-colors"
              >
                {pending ? "Sending..." : countdown > 0 ? `Resend in ${countdown}s` : "Resend reset link"}
              </button>
            </div>

            <div className="pt-1 flex items-center justify-between gap-gutter-sm">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-label text-label-md text-deep-forest-green hover:text-primary transition-colors duration-state-change"
              >
                <Icon name="arrow_back" className="text-title-md" />
                <span>Back to sign in</span>
              </Link>
              <button
                type="button"
                onClick={handleUseDifferentEmail}
                className="font-label text-label-md text-on-surface-variant hover:text-deep-forest-green transition-colors"
              >
                Try another email
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
