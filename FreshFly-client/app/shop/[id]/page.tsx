import type { Metadata } from "next";
import { fetchProductDetail } from "../../../src/lib/catalogue";
import { ProductDetailPage } from "../../../src/views/ProductDetailPage";

/**
 * Product detail (Step 03A) — real API data via GET /api/v1/products/:idOrSlug.
 * The route param is the product slug (or ObjectId). Metadata is best-effort:
 * any fetch failure falls back to a generic title and the client page shows
 * the proper loading / error / not-found state.
 */

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const product = await fetchProductDetail(id);
    return {
      title: `FreshFly — ${product.name}`,
      description: `${product.name} (${product.unit})${product.storeName ? ` from ${product.storeName}` : ""} — order fresh on FreshFly.`,
    };
  } catch {
    return { title: "FreshFly — Product Not Found" };
  }
}

export default async function Page({ params }: PageProps<"/shop/[id]">) {
  const { id } = await params;
  return <ProductDetailPage slug={id} />;
}
