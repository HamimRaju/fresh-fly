"use client";

import { useState, type ReactNode } from "react";
import { BadgePercent, CheckCircle2, TriangleAlert } from "lucide-react";
import { COUPONS, computeTotals, type CartLine, type DeliveryMethod } from "../../lib/customer-data";
import { formatPrice } from "../../lib/shop-data";
import { ProductImage } from "../product/ProductImage";

/** Coupon input shared by Cart + Checkout (FRESH10 = 10% off, per Stitch copy). */
export function CouponForm({ appliedCode, onApply }: {
  appliedCode: string | null;
  onApply: (code: string | null) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function apply() {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    if (COUPONS[trimmed]) {
      onApply(trimmed);
      setError(null);
    } else {
      onApply(null);
      setError(`Coupon “${trimmed}” is invalid or expired.`);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor="coupon" className="sr-only">Coupon code (try FRESH10)</label>
        <input id="coupon" value={code} onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Coupon code (try FRESH10)"
          disabled={!!appliedCode}
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:bg-cream" />
        {appliedCode ? (
          <button type="button" onClick={() => { onApply(null); setCode(""); }} aria-label="Remove coupon"
            className="h-10 shrink-0 rounded-md border border-line bg-white px-4 text-sm font-medium text-forest hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
            Remove
          </button>
        ) : (
          <button type="button" onClick={apply}
            className="h-10 shrink-0 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
            Apply
          </button>
        )}
      </div>
      {appliedCode && (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Coupon {appliedCode} applied
        </p>
      )}
      {error && (
        <p role="alert" className="inline-flex items-center gap-1.5 text-sm font-medium text-error">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

interface Props {
  lines: CartLine[];
  deliveryMethod?: DeliveryMethod;
  appliedCode: string | null;
  onApplyCoupon: (code: string | null) => void;
  /** Checkout shows thumbnails + per-line math; Cart keeps the panel compact. */
  showLines?: boolean;
  children?: ReactNode;
}

/** Shared price breakdown — identical totals logic on Cart, Checkout, Confirmation. */
export function OrderSummary({ lines, deliveryMethod = "standard", appliedCode, onApplyCoupon, showLines = false, children }: Props) {
  const t = computeTotals(lines, { deliveryMethod, couponCode: appliedCode ?? undefined });
  const row = "flex items-center justify-between text-sm tabular-nums";

  return (
    <section aria-label="Order summary" className="rounded-lg border border-line bg-white p-5 shadow-sm">
      <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm text-forest">
        <BadgePercent className="size-5 text-brand" aria-hidden="true" /> Your Order
      </h2>

      {showLines && (
        <ul className="mt-4 flex flex-col divide-y divide-line">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex items-center gap-3 py-2.5">
              <ProductImage src={product.image} alt={product.name}
                className="size-12 shrink-0 rounded-md bg-cream object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-forest">{product.name}</p>
                <p className="text-xs text-muted tabular-nums">
                  {product.unit} × {quantity} · {formatPrice(product.price)}
                </p>
              </div>
              <span className="text-sm font-semibold text-forest tabular-nums">
                {formatPrice(product.price * quantity)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-col gap-4">
        <CouponForm appliedCode={appliedCode} onApply={onApplyCoupon} />
        <dl className="flex flex-col gap-2 border-t border-line pt-4 text-muted">
          <div className={row}><dt>Subtotal</dt><dd className="text-forest">{formatPrice(t.subtotal)}</dd></div>
          <div className={row}><dt>Delivery Fee</dt><dd className="text-forest">{formatPrice(t.deliveryFee)}</dd></div>
          <div className={row}><dt>Discount</dt><dd className="text-forest">{formatPrice(t.discount)}</dd></div>
          {t.couponDiscount > 0 && (
            <div className={cxRow}><dt>Coupon Discount</dt><dd>−{formatPrice(t.couponDiscount)}</dd></div>
          )}
        </dl>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="font-headline text-title-md text-forest">Estimated Total</span>
          <span className="text-lg font-bold text-forest tabular-nums" aria-live="polite">{formatPrice(t.total)}</span>
        </div>
      </div>

      {children}
    </section>
  );
}

const cxRow = "flex items-center justify-between text-sm tabular-nums text-brand";
