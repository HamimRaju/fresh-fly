import type { Metadata } from "next";
import { AdminAnalyticsPage } from "../../../src/views/AdminAnalyticsPage";

/** Marketplace Analytics — converted from stitch/admin_analytics_reports.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Marketplace Analytics — Fresh Fly Admin" };

export default function Page() {
  return <AdminAnalyticsPage />;
}
