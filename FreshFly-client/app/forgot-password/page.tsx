import type { Metadata } from "next";
import { ForgotPasswordForm } from "../../src/components/auth/ForgotPasswordForm";

/** FreshFly Forgot Password — converted from stitch/freshfly_forgot_password.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — Forgot Password",
  description: "Enter your FreshFly email address and we'll send you a link to reset your password.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
