import type { Metadata } from "next";
import { MyStorePage } from "../../../src/views/MyStorePage";

/** My Store — converted from stitch/freshfly_store_manager_my_store.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "My Store — Fresh Fly Manager" };

export default function Page() {
  return <MyStorePage />;
}
