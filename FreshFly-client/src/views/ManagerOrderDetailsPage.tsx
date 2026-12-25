"use client";

/**
 * Manager Order Details & Fulfilment (Step 03E) —
 * GET/ PATCH /api/v1/store-manager/orders/:id(/fulfilment), always scoped
 * to the manager’s assigned store server-side (other stores’ items in the
 * same order are not shown). Unpaid SSLCommerz orders cannot enter
 * fulfilment — the server enforces this and errors surface verbatim.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { fetchStoreOrder, nextFulfilmentStatuses, setFulfilmentStatus, type StoreOrderDto } from "../lib/manager-api";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { resolveProductImage } from "../lib/product-image-resolution";
import { ProductImage } from "../components/product/ProductImage";
import { formatPrice } from "../lib/shop-data";
import { FeedbackBanner, ManagerPageHeader, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";

function fmtDateTime(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ManagerOrderDetailsPage({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<StoreOrderDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const dto = await fetchStoreOrder(orderId, controller.signal);
        if (!cancelled) { setOrder(dto); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load this order.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [orderId, retryNonce]);

  async function advance(status: "processing" | "out_for_delivery" | "delivered") {
    if (!order) return;
    setBusy(true);
    try {
      const updated = await setFulfilmentStatus(order.id, status);
      setOrder(updated);
      setFeedback({ kind: "success", text: `Fulfilment moved to ${ORDER_STATUS_LABELS[updated.fulfilment.status]}.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update fulfilment." });
    } finally {
      setBusy(false);
    }
  }

  const nextSteps = order ? nextFulfilmentStatuses(order.fulfilment.status) : [];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/store-manager/orders" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to Orders
      </Link>
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager", href: "/store-manager" }, { label: "Orders", href: "/store-manager/orders" }, { label: "Order Details" }]}
        title={order ? `Order ${order.publicOrderNo}` : "Order Details"}
        description={order ? `Placed ${fmtDateTime(order.placedAt)} · your store’s items only` : undefined}
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load this order" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !order ? (
        <div aria-busy="true" aria-label="Loading order" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <section aria-label="Fulfilment" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm text-forest">Fulfilment</h2>
                <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                  <AdminStatusBadge value={ORDER_STATUS_LABELS[order.fulfilment.status]} />
                  {order.paymentStatus === "paid" ? "Paid" : "Unpaid"} · {PAYMENT_METHOD_LABELS[order.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ?? order.paymentMethod}
                  {" · "}{order.deliveryMethod}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {nextSteps.map((s) => (
                  <Button key={s} variant="primary" size="sm" disabled={busy} aria-busy={busy}
                    onClick={() => { void advance(s); }}>
                    Move to {ORDER_STATUS_LABELS[s]}
                  </Button>
                ))}
                {nextSteps.length === 0 && (
                  <span className="text-sm text-muted">No further fulfilment steps.</span>
                )}
              </div>
            </div>
            {order.paymentMethod === "sslcommerz" && order.paymentStatus !== "paid" && (
              <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Online payment must be verified by SSLCommerz before fulfilment can advance (enforced server-side).
              </p>
            )}
          </section>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section aria-label="Your items in this order" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
              <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
                <h2 className="font-headline text-headline-sm text-forest">Your Items</h2>
                <span className="text-sm text-muted tabular-nums">{order.fulfilment.items.reduce((s, i) => s + i.quantity, 0)} items</span>
              </div>
              <ul className="divide-y divide-line">
                {order.fulfilment.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-4 py-3.5">
                    <ProductImage src={resolveProductImage({ id: item.productId, images: [item.image] })} alt={item.name} className="size-14 shrink-0 rounded-md object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-forest">{item.name}</p>
                      <p className="text-sm text-muted">{item.unit}</p>
                      <p className="text-sm text-muted tabular-nums">Qty: {item.quantity} × {formatPrice(poishaToTaka(item.pricePoisha))}</p>
                    </div>
                    <p className="font-semibold tabular-nums text-forest">{formatPrice(poishaToTaka(item.lineSubtotalPoisha))}</p>
                  </li>
                ))}
              </ul>
              <p className="flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className="text-muted">Your gross (pre-discount share)</span>
                <span className="font-semibold tabular-nums text-forest">{formatPrice(poishaToTaka(order.fulfilment.grossOrderValuePoisha))}</span>
              </p>
            </section>

            <section aria-label="Delivery information" className="rounded-lg border border-line bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-headline text-headline-sm text-forest">
                <MapPin className="size-5 text-brand" aria-hidden="true" /> Delivery Information
              </h2>
              <dl className="mt-4 flex flex-col gap-3 text-sm">
                <div>
                  <dt className="text-muted">Recipient</dt>
                  <dd className="font-medium text-forest">{order.deliveryAddress.name}</dd>
                  <dd className="inline-flex items-center gap-1 text-muted">
                    <Phone className="size-3.5" aria-hidden="true" /> {order.deliveryAddress.phone}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Delivery Address</dt>
                  <dd className="text-forest">
                    {[order.deliveryAddress.street, order.deliveryAddress.apartment, order.deliveryAddress.area, order.deliveryAddress.city, order.deliveryAddress.postalCode]
                      .filter(Boolean)
                      .join(", ")}
                  </dd>
                </div>
                {order.deliveryAddress.notes && (
                  <div>
                    <dt className="text-muted">Instructions</dt>
                    <dd className="text-forest">{order.deliveryAddress.notes}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted">Delivery Method</dt>
                  <dd className="text-forest">{order.deliveryMethod}</dd>
                </div>
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
