import type { Metadata } from "next";
import { EditProductPage } from "../../../../../src/views/EditProductPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Edit Product — Fresh Fly Manager" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditProductPage productId={id} />;
}
