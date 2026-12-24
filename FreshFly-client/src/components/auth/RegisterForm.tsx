"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signUp } from "../../lib/auth-client";
import {
  passwordChecks,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
  validatePhotoUrl,
  validateRole,
  type AccountRole,
} from "../../lib/auth-validation";
import { authErrorBanner, type AuthBanner } from "../../lib/auth-errors";
import { cx } from "../../lib/cx";
import { AuthFeedback } from "./AuthFeedback";
import { AuthDivider, AuthPrimaryButton, GoogleAuthButton } from "./AuthButtons";
import { FormField, PasswordField } from "./FormField";
import { RoleSelector } from "./RoleSelector";
import { useGoogleAuth } from "./useGoogleAuth";

/**
 * Registration form — converted from stitch/freshfly_register.html, wired to
 * Better Auth signUp.email. Validation, live password helper, RoleSelector,
 * loading and feedback states follow the Authentication UI States spec.
 * The chosen account type is not sent to the server (see RoleSelector note).
 */

function Requirement({ met, children }: { met: boolean; children: string }) {
  return <span className={cx(met && "text-primary font-medium")}>{children}</span>;
}

export function RegisterForm() {
  const router = useRouter();
  const { connecting, startGoogleSignIn } = useGoogleAuth("/");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [role, setRole] = useState<AccountRole | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    photoUrl?: string;
    role?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [banner, setBanner] = useState<AuthBanner | null>(null);
  const [pending, setPending] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  const checks = useMemo(() => passwordChecks(password), [password]);

  async function attemptSignUp() {
    setBanner(null);
    const nextErrors = {
      name: validateName(name),
      email: validateEmail(email),
      photoUrl: validatePhotoUrl(photoUrl),
      role: validateRole(role),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setPending(true);
    try {
      const { error } = await signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        image: photoUrl.trim() || undefined,
      });
      if (error) {
        const mapped = authErrorBanner(error, {
          variant: "error",
          message: "We couldn't create your account right now. Please try again.",
        });
        setBanner({
          ...mapped,
          onRetry: mapped.icon === "wifi_off" ? () => void attemptSignUp() : undefined,
        });
        return;
      }
      // Better Auth auto-signs-in after sign-up (requireEmailVerification is
      // off), so a session cookie already exists — go straight home instead
      // of sending a signed-in user back to the login page. The selected
      // account type is not sent to the server (see RoleSelector note), so
      // the account is a customer account until an admin changes it.
      setBanner({
        variant: "success",
        message: "Account created. Welcome to FreshFly.",
      });
      redirectTimer.current = setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1200);
    } catch {
      setBanner({
        variant: "error",
        icon: "wifi_off",
        title: "Network error:",
        message: "Could not reach the server. Make sure the API is running, then retry.",
        onRetry: () => void attemptSignUp(),
      });
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attemptSignUp();
  }

  async function handleGoogle() {
    setErrors({});
    setBanner(null);
    const result = await startGoogleSignIn();
    if (result) setBanner(result);
  }

  const busy = pending || connecting;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-forest-green">
          Create your account
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Join FreshFly and start shopping fresh.
        </p>
      </div>

      {banner && <AuthFeedback banner={banner} onDismiss={() => setBanner(null)} />}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-sm">
        <FormField
          label="Full Name"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          placeholder="Nadia Rahman"
          value={name}
          disabled={busy}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        <FormField
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="name@example.com"
          value={email}
          disabled={busy}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FormField
          label="Profile Photo URL"
          optional
          name="photoUrl"
          type="url"
          placeholder="https://example.com/photo.jpg"
          value={photoUrl}
          disabled={busy}
          error={errors.photoUrl}
          onChange={(e) => setPhotoUrl(e.target.value)}
        />

        <RoleSelector
          value={role}
          error={errors.role}
          onChange={(next) => {
            setRole(next);
            setErrors((prev) => ({ ...prev, role: undefined }));
          }}
        />

        <div className="pt-1">
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            required
            placeholder="Create a password"
            value={password}
            disabled={busy}
            error={errors.password}
            hint={
              <>
                <Requirement met={checks.length}>At least 8 characters</Requirement> ·{" "}
                <Requirement met={checks.upper}>One uppercase letter</Requirement> ·{" "}
                <Requirement met={checks.lower}>One lowercase letter</Requirement>
              </>
            }
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <PasswordField
          label="Confirm Password"
          name="confirmPassword"
          toggleLabel="confirm password"
          autoComplete="new-password"
          required
          placeholder="Re-enter your password"
          value={confirmPassword}
          disabled={busy}
          error={errors.confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <div className="mt-2">
          <AuthPrimaryButton loading={pending} loadingLabel="Creating account..." disabled={connecting}>
            Create account
          </AuthPrimaryButton>
        </div>
      </form>

      <AuthDivider />

      <GoogleAuthButton connecting={connecting} disabled={pending} onClick={() => void handleGoogle()} />

      <p className="font-body text-body-sm text-on-surface-variant text-center pt-1">
        Already have an account?
        <Link
          href="/login"
          className="font-label text-label-md text-primary hover:text-deep-forest-green transition-colors ml-1"
        >
          Sign in.
        </Link>
      </p>
    </>
  );
}
