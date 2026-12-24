import type { Metadata } from "next";
import { ManagerOrderDetailsPage } from "../../../../src/views/ManagerOrderDetailsPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Order ${id} — Fresh Fly Manager` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ManagerOrderDetailsPage orderId={id} />;
}
