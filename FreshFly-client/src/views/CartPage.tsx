"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, BadgePercent, CheckCircle2, ShoppingBasket, Trash2, TriangleAlert } from "lucide-react";
import { useCart } from "../lib/cart-context";
import { formatPrice } from "../lib/shop-data";
import {
  fetchProducts, poishaToTaka, PRODUCT_IMAGE_FALLBACK, toProduct,
  type ProductDto,
} from "../lib/catalogue";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { QuantitySelector } from "../components/customer/QuantitySelector";
import { Recommendations } from "../components/customer/Recommendations";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { CartSkeleton } from "../components/ui/Skeletons";
import { buttonClasses } from "../lib/button-classes";
import { cx } from "../lib/cx";
import {
  DEMO_CATALOGUE_ENABLED, DEMO_PRODUCTS, DEMO_CATEGORY_NAMES, isDemoProductId,
} from "../lib/demo-catalogue";

/** Human labels for server unavailable reasons (cart.service resolveLines). */
const REASON_LABELS: Record<string, string> = {
  not_found: "No longer available",
  not_active: "No longer available",
  store_suspended: "Store unavailable",
  out_of_stock: "Out of stock",
  insufficient_stock: "Insufficient stock",
};

interface DisplayLine {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string;
  priceTaka: number;
  quantity: number;
  /** Server lines only: null for guest-resolved lines. */
  purchasable: boolean | null;
  unavailableReason?: string;
  lineSubtotalTaka: number;
}

/**
 * My Cart (Step 03B) — server-authoritative for signed-in customers:
 * lines, prices, subtotal/discount/total come from GET /api/v1/cart and are
 * never recomputed from client data. Guests see their in-memory session cart
 * resolved against the public catalogue with estimated totals (final pricing
 * is server-side after the guest merge on sign-in).
 */
export function CartPage() {
  const {
    items, hydrated, cart, cartLoading, cartError, isCustomer, actionError,
    clearActionError, retryCart, setQuantity, removeItem, applyCoupon, removeCoupon,
  } = useCart();
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);
  const [guestCatalogue, setGuestCatalogue] = useState<ProductDto[] | null>(null);

  useEffect(() => {
    clearActionError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Guests and demo mode resolve in-memory ids against the selected catalogue. */
  useEffect(() => {
    if (isCustomer && !DEMO_CATALOGUE_ENABLED) return;
    const controller = new AbortController();
    let cancelled = false;
    fetchProducts({ page: 1, limit: 100 }, controller.signal)
      .then(({ items: dtos }) => { if (!cancelled) setGuestCatalogue(dtos); })
      .catch(() => { if (!cancelled) setGuestCatalogue([]); });
    return () => { cancelled = true; controller.abort(); };
  }, [isCustomer]);

  const lines: DisplayLine[] = useMemo(() => {
    const localDemoLines = Object.entries(items)
      .filter(([id]) => isDemoProductId(id))
      .map(([id, quantity]) => {
        const dto = DEMO_PRODUCTS.find((product) => product.id === id);
        if (!dto) {
          return {
            productId: id, slug: "", name: "Unavailable demo item", unit: "",
            image: PRODUCT_IMAGE_FALLBACK, priceTaka: 0, quantity,
            purchasable: false, unavailableReason: "not_found", lineSubtotalTaka: 0,
          };
        }
        const product = toProduct(dto, DEMO_CATEGORY_NAMES);
        const purchasable = dto.availableQty >= quantity;
        return {
          productId: id,
          slug: dto.slug,
          name: product.name,
          unit: product.unit,
          image: product.image,
          priceTaka: product.price,
          quantity,
          purchasable,
          unavailableReason: purchasable ? undefined : "insufficient_stock",
          lineSubtotalTaka: product.price * quantity,
        };
      });
    if (isCustomer && cart) {
      return [
        ...(cart?.lines ?? []).map((l) => ({
          productId: l.productId,
          slug: l.slug,
          name: l.name,
          unit: l.unit,
          image: l.image ?? PRODUCT_IMAGE_FALLBACK,
          priceTaka: poishaToTaka(l.pricePoisha),
          quantity: l.quantity,
          purchasable: l.purchasable,
          unavailableReason: l.unavailableReason,
          lineSubtotalTaka: poishaToTaka(l.lineSubtotalPoisha),
        })),
        ...localDemoLines,
      ];
    }
    if (!guestCatalogue) return [];
    const byId = new Map(guestCatalogue.map((d) => [d.id, d]));
    return [
      ...Object.entries(items)
      .filter(([id]) => !isDemoProductId(id) && byId.has(id))
      .map(([id, quantity]) => {
        const dto = byId.get(id)!;
        const product = toProduct(dto);
        return {
          productId: id,
          slug: dto.slug,
          name: product.name,
          unit: product.unit,
          image: product.image,
          priceTaka: product.price,
          quantity,
          purchasable: null,
          lineSubtotalTaka: product.price * quantity,
        };
      }),
      ...localDemoLines,
    ];
  }, [isCustomer, cart, guestCatalogue, items]);

  const itemCount = lines.reduce((s, l) => s + l.quantity, 0);
  const hasDemoLines = lines.some((line) => isDemoProductId(line.productId));
  const hasGenuineLines = lines.some((line) => !isDemoProductId(line.productId));

  const totals = useMemo(() => {
    if (isCustomer && cart) {
      const demoSubtotalPoisha = lines
        .filter((line) => isDemoProductId(line.productId) && line.purchasable !== false)
        .reduce((sum, line) => sum + Math.round(line.lineSubtotalTaka * 100), 0);
      return {
        subtotal: poishaToTaka(cart.subtotalPoisha + demoSubtotalPoisha),
        discount: poishaToTaka(cart.discountPoisha),
        deliveryFee: cart.deliveryFeePoisha == null ? null : poishaToTaka(cart.deliveryFeePoisha),
        total: poishaToTaka(cart.totalPoisha + demoSubtotalPoisha),
      };
    }
    const subtotal = lines.reduce((s, l) => s + l.lineSubtotalTaka, 0);
    return { subtotal, discount: 0, deliveryFee: null, total: subtotal };
  }, [isCustomer, cart, lines]);

  const appliedCoupon = isCustomer && hasGenuineLines ? cart?.coupon ?? null : null;

  async function onApplyCoupon(e: FormEvent) {
    e.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponNotice(null);
    const ok = await applyCoupon(code);
    setCouponBusy(false);
    if (!ok) setCouponNotice("That coupon couldn’t be applied. Check the code and try again.");
  }

  async function onRemoveCoupon() {
    setCouponBusy(true);
    setCouponNotice(null);
    const ok = await removeCoupon();
    setCouponBusy(false);
    if (!ok) setCouponNotice("Couldn’t remove the coupon. Please retry.");
    else setCouponInput("");
  }

  const row = "flex items-center justify-between text-sm tabular-nums";

  return (
    <CustomerShell>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col justify-between gap-3 border-b border-line pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">My Cart</h1>
              <span className="rounded bg-softlime px-2.5 py-0.5 text-xs font-bold text-forest tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
            </div>
            <p className="mt-1 text-muted">Review your groceries before checking out.</p>
          </div>
          <Link href="/shop" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
            Continue Shopping <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>

        {hasDemoLines ? (
          <p role="status" className="rounded-lg border border-line bg-cream px-4 py-3 text-sm text-forest">
            Sample items stay in this browser session and are priced again by Fresh Fly’s server. They use sandbox checkout only and never reserve genuine inventory or count toward genuine business metrics.
          </p>
        ) : !isCustomer && lines.length > 0 && (
          <p role="status" className="rounded-lg border border-line bg-cream px-4 py-3 text-sm text-forest">
            You’re browsing as a guest.{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link>{" "}
            to save this cart to your account — guest items are merged automatically, and final pricing is confirmed by the server.
          </p>
        )}

        {actionError && (
          <p role="alert" className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-error">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> {actionError}
          </p>
        )}

        {!hydrated || cartLoading || ((!isCustomer || DEMO_CATALOGUE_ENABLED) && guestCatalogue == null && Object.keys(items).length > 0) ? (
          <CartSkeleton rows={3} />
        ) : isCustomer && cartError ? (
          <ErrorState title="Couldn’t load your cart" message={cartError} onRetry={retryCart} />
        ) : lines.length === 0 ? (
          <EmptyState
            icon={<ShoppingBasket className="size-5" aria-hidden="true" />}
            title="Your cart is empty"
            description="Browse fresh produce, dairy, and pantry staples from local FreshFly stores."
            action={<Link href="/shop" className={buttonClasses("primary")}>Start Shopping</Link>}
            secondaryAction={<Link href="/assistant" className={buttonClasses("outline")}>Ask Assistant</Link>}
          />
        ) : (
          <section aria-label="Shopping Cart Items and Order Summary" className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="divide-y divide-line rounded-lg border border-line bg-white shadow-sm lg:col-span-7">
              {lines.map((line) => {
                const reasonLabel = line.unavailableReason
                  ? REASON_LABELS[line.unavailableReason] ?? "Unavailable"
                  : null;
                const unavailable = line.purchasable === false;
                return (
                  <article key={line.productId} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-4">
                      <img src={line.image} alt={line.name} loading="lazy" decoding="async"
                        className={cx("size-20 shrink-0 rounded-md bg-cream object-cover", unavailable && "grayscale-[35%]")} />
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-forest">
                          {line.slug ? (
                            <Link href={`/shop/${line.slug}`} className="hover:text-brand focus-visible:outline-2 focus-visible:outline-forest">
                              {line.name}
                            </Link>
                          ) : (
                            line.name
                          )}
                        </h2>
                        <p className="text-sm text-muted">{line.unit}</p>
                        <p className="mt-0.5 text-xs text-muted tabular-nums">{formatPrice(line.priceTaka)} / unit</p>
                        {reasonLabel && (
                          <p role="status" className="mt-0.5 text-xs font-medium text-error">{reasonLabel}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-6">
                      {unavailable ? (
                        <span className="w-16 text-center text-sm font-semibold text-muted tabular-nums" aria-label="Quantity">
                          × {line.quantity}
                        </span>
                      ) : (
                        <QuantitySelector name={line.name} quantity={line.quantity}
                          onChange={(q) => { void setQuantity(line.productId, q); }} />
                      )}
                      <span className="w-16 text-right font-semibold text-forest tabular-nums">
                        {formatPrice(line.lineSubtotalTaka)}
                      </span>
                      <button type="button" onClick={() => { void removeItem(line.productId); }}
                        aria-label={`Remove ${line.name} from cart`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-error focus-visible:outline-2 focus-visible:outline-forest">
                        <Trash2 className="size-4" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <section aria-label="Order summary" className="rounded-lg border border-line bg-white p-5 shadow-sm">
                <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm text-forest">
                  <BadgePercent className="size-5 text-brand" aria-hidden="true" /> Your Order
                </h2>

                <div className="mt-4 flex flex-col gap-4">
                  {isCustomer && hasGenuineLines ? (
                    <form onSubmit={onApplyCoupon} className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <label htmlFor="cart-coupon" className="sr-only">Coupon code</label>
                        <input id="cart-coupon" value={appliedCoupon ? appliedCoupon.code : couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Coupon code" disabled={Boolean(appliedCoupon) || couponBusy}
                          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:bg-cream" />
                        {appliedCoupon ? (
                          <button type="button" onClick={() => { void onRemoveCoupon(); }} disabled={couponBusy} aria-label="Remove coupon"
                            className="h-10 shrink-0 rounded-md border border-line bg-white px-4 text-sm font-medium text-forest hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest disabled:opacity-60">
                            Remove
                          </button>
                        ) : (
                          <button type="submit" disabled={couponBusy}
                            className="h-10 shrink-0 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:opacity-60">
                            {couponBusy ? "Applying…" : "Apply"}
                          </button>
                        )}
                      </div>
                      {appliedCoupon && (
                        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                          Coupon {appliedCoupon.code} {appliedCoupon.applied ? "applied" : "isn’t valid for this cart right now"}
                        </p>
                      )}
                      {couponNotice && (
                        <p role="alert" className="inline-flex items-center gap-1.5 text-sm font-medium text-error">
                          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> {couponNotice}
                        </p>
                      )}
                    </form>
                  ) : hasDemoLines ? (
                    <p className="text-sm text-muted">Coupons apply to genuine catalogue items only.</p>
                  ) : DEMO_CATALOGUE_ENABLED ? (
                    <p className="text-sm text-muted">Coupons are unavailable in the sample catalogue.</p>
                  ) : (
                    <p className="text-sm text-muted">
                      <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link> to apply a coupon — discounts are verified by the server.
                    </p>
                  )}

                  <dl className="flex flex-col gap-2 border-t border-line pt-4 text-muted">
                    <div className={row}><dt>Subtotal</dt><dd className="text-forest">{formatPrice(totals.subtotal)}</dd></div>
                    {totals.discount > 0 && (
                      <div className={row}><dt>Coupon Discount</dt><dd>−{formatPrice(totals.discount)}</dd></div>
                    )}
                    <div className={row}>
                      <dt>Delivery Fee</dt>
                      <dd className="text-forest">{totals.deliveryFee == null ? "Calculated at checkout" : formatPrice(totals.deliveryFee)}</dd>
                    </div>
                  </dl>
                  <div className="flex items-center justify-between border-t border-line pt-4">
                    <span className="font-headline text-title-md text-forest">
                      {isCustomer && !DEMO_CATALOGUE_ENABLED && !hasDemoLines ? "Total" : "Estimated Total"}
                    </span>
                    <span className="font-headline text-headline-sm text-forest tabular-nums">{formatPrice(totals.total)}</span>
                  </div>
                  {hasDemoLines ? (
                    <p className="text-xs text-muted">Sample prices are estimates; the server confirms the final sandbox checkout amount.</p>
                  ) : DEMO_CATALOGUE_ENABLED ? (
                    <p className="text-xs text-muted">Demo estimate from the sample catalogue.</p>
                  ) : !isCustomer ? (
                    <p className="text-xs text-muted">Guest estimate from catalogue prices — the server confirms pricing after sign-in.</p>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <Link href="/checkout" className={buttonClasses("primary", "lg", "w-full")}>
                    Proceed to Checkout <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link href="/shop" className={buttonClasses("outline", "md", "w-full")}>Continue Shopping</Link>
                </div>
              </section>
            </div>
          </section>
        )}

        <Recommendations title="You might also need" excludeIds={lines.map((l) => l.productId)} />
      </div>
    </CustomerShell>
  );
}
