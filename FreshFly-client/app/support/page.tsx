import type { Metadata } from "next";
import { SupportPage } from "../../src/views/SupportPage";

/** FreshFly Help & Support Center — converted from stitch/freshfly_customer_support_help_center.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "Help & Support — Fresh Fly",
  description:
    "Find answers about orders, payments, refunds, and your account, or submit a support request to the FreshFly team.",
};

export default function Page() {
  return <SupportPage />;
}
