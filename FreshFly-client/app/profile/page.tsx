import type { Metadata } from "next";
import { ProfilePage } from "../../src/views/ProfilePage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Profile & Account Settings — Fresh Fly" };

export default function Page() {
  return <ProfilePage />;
}
