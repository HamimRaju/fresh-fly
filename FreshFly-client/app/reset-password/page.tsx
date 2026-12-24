import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetPasswordForm } from "../../src/components/auth/ResetPasswordForm";

/** FreshFly Reset Password — landing page for the Better Auth reset email link (?token=…). UI only; reset call wired when backend ships. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — Reset Password",
  description: "Set a new password for your FreshFly account.",
};

// useSearchParams (token/error) requires a Suspense boundary (Next.js 16).
export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center px-gutter-md py-gutter-xl" role="status">
          <p className="text-on-surface-variant">Loading…</p>
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
