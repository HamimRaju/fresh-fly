import type { Metadata } from "next";
import { ManagerHelpPage } from "../../../src/views/ManagerHelpPage";

/** Help & Support Center — converted from stitch/freshfly_store_manager_help_support_center.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Help & Support — Fresh Fly Manager" };

export default function Page() {
  return <ManagerHelpPage />;
}
