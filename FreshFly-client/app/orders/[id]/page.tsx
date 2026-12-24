import type { Metadata } from "next";
import { OrderDetailsPage } from "../../../src/views/OrderDetailsPage";

/**
 * Order detail (Step 03D) — the route param is the server publicOrderNo
 * (or ObjectId); the client view fetches GET /api/v1/orders/:idOrPublicNo
 * and renders loading / error / not-found states. No mock SSG params.
 */

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Order ${id} — Fresh Fly`,
    description: `Live status and payment details for order ${id}.`,
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetailsPage orderRef={id} />;
}
