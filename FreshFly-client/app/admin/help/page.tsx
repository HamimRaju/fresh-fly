import type { Metadata } from "next";
import { AdminHelpPage } from "../../../src/views/AdminHelpPage";

/** Help & Support — converted from stitch/admin_help_support_management.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Help & Support — Fresh Fly Admin" };

export default function Page() {
  return <AdminHelpPage />;
}
