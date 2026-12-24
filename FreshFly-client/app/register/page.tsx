import type { Metadata } from "next";
import { AuthShell } from "../../src/components/auth/AuthShell";
import { RegisterForm } from "../../src/components/auth/RegisterForm";

/** FreshFly Create Account — converted from stitch/freshfly_register.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "FreshFly — Create Account",
  description: "Create your FreshFly account and start shopping fresh groceries from local stores.",
};

export default function RegisterPage() {
  return (
    <AuthShell
      panelLabel="Create Account"
      brandImage="/stitch/promo-basket.jpg"
      brandImageAlt="Fresh seasonal fruits and vegetables arranged in a woven grocery basket"
      headline="A fresher way to shop."
      copy="Join FreshFly and make your everyday grocery shopping simpler, smarter, and fresher."
      formWidthClass="max-w-md"
      compactBrand
    >
      <RegisterForm />
    </AuthShell>
  );
}
