import type { Metadata } from "next";
import { ManagerAccountSettingsPage } from "../../../src/views/ManagerAccountSettingsPage";

/** Account Settings — converted from stitch/freshfly_store_manager_account_settings.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Account Settings — Fresh Fly Manager" };

export default function Page() {
  return <ManagerAccountSettingsPage />;
}
