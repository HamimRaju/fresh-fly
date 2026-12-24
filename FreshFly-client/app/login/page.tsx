import type { Metadata } from "next";
import { AuthShell } from "../../src/components/auth/AuthShell";
import { LoginForm } from "../../src/components/auth/LoginForm";
import type { AuthBanner } from "../../src/lib/auth-errors";

/** FreshFly Sign In — converted from stitch/freshfly_login.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — Sign In",
  description: "Sign in to your FreshFly account to shop fresh groceries, track orders, and check out faster.",
};

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string; reason?: string; registered?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { callbackUrl, reason, registered } = await searchParams;

  // UI-states spec (section D): session-expired warning / registration success.
  let initialBanner: AuthBanner | null = null;
  if (reason === "expired") {
    initialBanner = {
      variant: "warning",
      title: "Session expired:",
      message: "Please sign in again to continue.",
    };
  } else if (reason === "google-error") {
    initialBanner = {
      variant: "warning",
      title: "Google sign-in unavailable:",
      message: "Please use your email to sign in.",
    };
  } else if (registered) {
    initialBanner = {
      variant: "success",
      message: "Account created. Welcome to FreshFly.",
    };
  }

  return (
    <AuthShell
      panelLabel="Sign In"
      brandImage="/stitch/hero-1.jpg"
      brandImageAlt="Freshly harvested vegetables, greens, and everyday groceries in a market basket"
      headline="Good food starts here."
      copy="Your everyday groceries, thoughtfully selected and delivered fresh."
    >
      <LoginForm callbackUrl={callbackUrl} initialBanner={initialBanner} />
    </AuthShell>
  );
}
