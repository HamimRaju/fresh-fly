import type { Metadata } from "next";
import { AdminSettingsPage } from "../../../src/views/AdminSettingsPage";

/** Admin Settings — converted from stitch/admin_profile_settings.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Admin Settings — Fresh Fly Admin" };

export default function Page() {
  return <AdminSettingsPage />;
}
