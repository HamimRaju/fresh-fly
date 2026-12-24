"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "../../lib/auth-client";
import { validateEmail, validateSignInPassword } from "../../lib/auth-validation";
import { authErrorBanner, type AuthBanner } from "../../lib/auth-errors";
import { AuthFeedback } from "./AuthFeedback";
import { AuthDivider, AuthPrimaryButton, GoogleAuthButton } from "./AuthButtons";
import { FormField, PasswordField } from "./FormField";
import { safeCallbackUrl, useGoogleAuth } from "./useGoogleAuth";

/**
 * Sign-in form — converted from stitch/freshfly_login.html, wired to the
 * Better Auth React client (signIn.email). Field errors, loading button,
 * Google "Connecting..." and the success/invalid-credentials/network
 * banners follow the Authentication UI States spec (sections B–D).
 */

interface LoginFormProps {
  callbackUrl?: string;
  /** Set by the login page for ?reason=expired / ?registered=1 arrivals. */
  initialBanner?: AuthBanner | null;
}

export function LoginForm({ callbackUrl, initialBanner = null }: LoginFormProps) {
  const router = useRouter();
  const target = safeCallbackUrl(callbackUrl);
  const { connecting, startGoogleSignIn } = useGoogleAuth(target);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [banner, setBanner] = useState<AuthBanner | null>(initialBanner);
  const [pending, setPending] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  function clearFieldErrors() {
    setEmailError(undefined);
    setPasswordError(undefined);
  }

  async function attemptSignIn() {
    clearFieldErrors();
    setBanner(null);

    const nextEmailError = validateEmail(email);
    const nextPasswordError = validateSignInPassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextEmailError || nextPasswordError) return;

    setPending(true);
    try {
      const { error } = await signIn.email({ email: email.trim(), password, rememberMe });
      if (error) {
        const mapped = authErrorBanner(error, {
          variant: "error",
          title: "Invalid credentials:",
          message: "Email or password is incorrect.",
        });
        setBanner({
          ...mapped,
          onRetry: mapped.icon === "wifi_off" ? () => void attemptSignIn() : undefined,
        });
        return;
      }
      setBanner({
        variant: "success",
        message: "Signed in. Taking you to your FreshFly account.",
      });
      redirectTimer.current = setTimeout(() => {
        router.replace(target);
        router.refresh();
      }, 700);
    } catch {
      setBanner({
        variant: "error",
        icon: "wifi_off",
        title: "Network error:",
        message: "Could not reach the server. Make sure the API is running, then retry.",
        onRetry: () => void attemptSignIn(),
      });
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attemptSignIn();
  }

  async function handleGoogle() {
    clearFieldErrors();
    setBanner(null);
    const result = await startGoogleSignIn();
    if (result) setBanner(result);
  }

  const busy = pending || connecting;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
          Welcome back
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">Sign in to your FreshFly account.</p>
      </div>

      {banner && <AuthFeedback banner={banner} onDismiss={() => setBanner(null)} />}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="name@example.com"
          value={email}
          disabled={busy}
          error={emailError}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="Enter your password"
          value={password}
          disabled={busy}
          error={passwordError}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="flex items-center justify-between gap-gutter-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              disabled={busy}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary/20"
            />
            <span className="font-body text-body-sm text-on-surface">Remember me</span>
          </label>
          <Link
            href="/forgot-password"
            className="font-label text-label-md text-primary hover:text-deep-forest-green transition-colors duration-state-change"
          >
            Forgot password?
          </Link>
        </div>

        <AuthPrimaryButton loading={pending} loadingLabel="Signing in..." disabled={connecting}>
          Sign in
        </AuthPrimaryButton>
      </form>

      <AuthDivider />

      <GoogleAuthButton connecting={connecting} disabled={pending} onClick={() => void handleGoogle()} />

      <p className="font-body text-body-sm text-on-surface-variant text-center pt-1">
        New to FreshFly?
        <Link
          href="/register"
          className="font-label text-label-md text-primary hover:text-deep-forest-green transition-colors ml-1"
        >
          Create an account.
        </Link>
      </p>
    </>
  );
}
