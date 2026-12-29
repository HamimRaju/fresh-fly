"use client";

/**
 * Checkout (Step 03D) — real server order placement:
 *   GET  /api/v1/users/me/addresses   (saved-address selection)
 *   GET  /api/v1/delivery/coverage    (advisory probe; server re-checks at placement)
 *   POST /api/v1/orders               (strict schema, idempotency key, server pricing)
 *   POST /api/v1/payments/initiate    (SSLCommerz only; redirects to gatewayUrl)
 *   POST /api/v1/cart/coupon          (via CartProvider, server-validated)
 *
 * Money authority: every price/total shown before placement comes from the
 * server cart DTO; the placed order's totals come from the order DTO.
 * Delivery fees have NO public quote endpoint — they are confirmed by the
 * server at placement and shown on the confirmation page (never invented
 * here). Payment is never marked paid client-side: COD orders stay
 * `unpaid` until delivery, SSLCommerz orders stay `pending_payment` until
 * a server-verified SSLCommerz success notification is accepted.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Banknote, BadgePercent, CheckCircle2, CreditCard, Loader2, Lock, Truck, TriangleAlert, Zap,
} from "lucide-react";
import { useCart } from "../lib/cart-context";
import { useSession } from "../lib/auth-client";
import { CITIES } from "../lib/customer-data";
import { formatPrice } from "../lib/shop-data";
import { poishaToTaka, PRODUCT_IMAGE_FALLBACK } from "../lib/catalogue";
import {
  buildCheckoutPayload, createOrder, newIdempotencyKey,
  type ServerDeliveryMethod, type ServerPaymentMethod,
} from "../lib/orders-api";
import { DEMO_PRODUCTS, isDemoProductId } from "../lib/demo-catalogue";
import { fetchAddresses, isValidServerBdPhone, normalizeBdPhone, type AddressDto } from "../lib/profile-api";
import { checkDeliveryCoverage, type DeliveryCoverage } from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { CheckoutStepper } from "../components/customer/CheckoutStepper";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { CheckoutSkeleton } from "../components/ui/Skeletons";
import { Input, Textarea } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Badge } from "../components/ui/Badge";
import { buttonClasses } from "../lib/button-classes";
import { cx } from "../lib/cx";
import { DEMO_CATALOGUE_ENABLED } from "../lib/demo-catalogue";

interface FormState {
  name: string; phone: string; street: string; apartment: string;
  area: string; city: string; postalCode: string; notes: string;
}

interface CheckoutLine {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  image: string | null;
  pricePoisha: number;
  quantity: number;
  lineSubtotalPoisha: number;
  purchasable: boolean;
  unavailableReason?: string;
  isDemo: boolean;
}

const EMPTY_FORM: FormState = {
  name: "", phone: "", street: "", apartment: "",
  area: "", city: "Dhaka", postalCode: "", notes: "",
};

function validateInline(f: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!f.name.trim()) errors.name = "Please enter the recipient’s full name.";
  if (!f.phone.trim()) errors.phone = "Please enter a phone number.";
  else if (!isValidServerBdPhone(f.phone)) errors.phone = "Enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX).";
  if (!f.street.trim()) errors.street = "Please enter your street address.";
  if (!f.city.trim()) errors.city = "Please select a city.";
  if (f.postalCode.trim().length > 20) errors.postalCode = "Postal code is too long.";
  return errors;
}

function formatSavedAddress(a: AddressDto): string {
  return [a.street, a.apartment, a.area, a.city, a.postalCode].filter(Boolean).join(", ");
}

const selectClasses =
  "block h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:outline-2 focus:outline-neutral-900";

const REASON_LABELS: Record<string, string> = {
  not_found: "No longer available",
  not_active: "No longer available",
  store_suspended: "Store unavailable",
  out_of_stock: "Out of stock",
  insufficient_stock: "Insufficient stock",
};

export function CheckoutPage() {
  const router = useRouter();
  const {
    cart, items, hydrated, isCustomer, applyCoupon, removeCoupon, clearCart, actionError,
  } = useCart();
  const { data: session, isPending: sessionPending } = useSession();
  const user = session?.user;
  const role = user && typeof user === "object" ? (user as Record<string, unknown>).role : undefined;
  const signedIn = Boolean(user);
  const nonCustomer = signedIn && role !== undefined && role !== "customer";

  const [addresses, setAddresses] = useState<AddressDto[] | null>(null);
  const [addressesError, setAddressesError] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [deliveryMethod, setDeliveryMethod] = useState<ServerDeliveryMethod>("standard");
  const [paymentMethod, setPaymentMethod] = useState<ServerPaymentMethod>("sslcommerz");
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [coverage, setCoverage] = useState<DeliveryCoverage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState<"idle" | "submitting" | "redirecting">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(newIdempotencyKey());

  /* Prefill recipient name from the signed-in account once (still editable). */
  useEffect(() => {
    if (!user) return;
    // oxlint-disable-next-line react/set-state-in-effect -- session is an external system; prefill editable form once it arrives
    setForm((prev) => ({ ...prev, name: prev.name || user.name || "" }));
  }, [user]);

  /* Load saved addresses for customers. */
  useEffect(() => {
    if (DEMO_CATALOGUE_ENABLED || !isCustomer) return;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchAddresses(controller.signal);
        if (cancelled) return;
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def) {
          setSelectedAddressId(def.id);
          setUseNewAddress(false);
        } else {
          setUseNewAddress(true);
        }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setAddresses([]);
        setAddressesError(err instanceof Error ? err.message : "Couldn’t load saved addresses.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [isCustomer]);

  const selectedSaved = addresses?.find((a) => a.id === selectedAddressId) ?? null;
  const inlineAddress = useNewAddress || !addresses || addresses.length === 0;

  const coverageProbe = useMemo(() => {
    if (inlineAddress) {
      return [form.area, form.city].filter(Boolean).join(" ").trim();
    }
    return selectedSaved ? [selectedSaved.area, selectedSaved.city].filter(Boolean).join(" ").trim() : "";
  }, [inlineAddress, form.area, form.city, selectedSaved]);

  /* Advisory coverage probe (debounced); the server re-checks at placement. */
  useEffect(() => {
    if (DEMO_CATALOGUE_ENABLED) return;
    if (!coverageProbe || coverageProbe.length < 3) {
      // oxlint-disable-next-line react/set-state-in-effect -- clearing a stale advisory result when the probe empties
      setCoverage(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      checkDeliveryCoverage(coverageProbe, controller.signal)
        .then((r) => setCoverage(r))
        .catch(() => setCoverage(null));
    }, 600);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [coverageProbe]);

  const genuineLines: CheckoutLine[] = (cart?.lines ?? []).map((line) => ({
    productId: line.productId,
    slug: line.slug,
    name: line.name,
    unit: line.unit,
    image: line.image,
    pricePoisha: line.pricePoisha,
    quantity: line.quantity,
    lineSubtotalPoisha: line.lineSubtotalPoisha,
    purchasable: line.purchasable,
    unavailableReason: line.unavailableReason,
    isDemo: false,
  }));
  const demoLines: CheckoutLine[] = Object.entries(items)
    .filter(([productId]) => isDemoProductId(productId))
    .map(([productId, quantity]) => {
      const product = DEMO_PRODUCTS.find((entry) => entry.id === productId);
      if (!product) {
        return {
          productId,
          slug: "",
          name: "Unavailable demo item",
          unit: "",
          image: null,
          pricePoisha: 0,
          quantity,
          lineSubtotalPoisha: 0,
          purchasable: false,
          unavailableReason: "not_found",
          isDemo: true,
        };
      }
      const purchasable = product.availableQty >= quantity;
      return {
        productId,
        slug: product.slug,
        name: product.name,
        unit: product.unit,
        image: product.images[0] ?? null,
        pricePoisha: product.pricePoisha,
        quantity,
        lineSubtotalPoisha: product.pricePoisha * quantity,
        purchasable,
        unavailableReason: purchasable ? undefined : "insufficient_stock",
        isDemo: true,
      };
    });
  const lines = [...genuineLines, ...demoLines];
  const hasDemoItems = demoLines.length > 0;
  const hasGenuineItems = genuineLines.length > 0;
  const unavailableLines = lines.filter((line) => !line.purchasable);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  async function placeOrder(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!isCustomer || lines.length === 0) return;

    let selection;
    if (inlineAddress) {
      const errs = validateInline(form);
      setErrors(errs);
      if (Object.keys(errs).length > 0) {
        document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
        return;
      }
      selection = {
        address: {
          name: form.name, phone: normalizeBdPhone(form.phone), street: form.street,
          apartment: form.apartment, area: form.area, city: form.city,
          postalCode: form.postalCode, notes: form.notes,
        },
      };
    } else {
      if (!selectedSaved) {
        setSubmitError("Please choose a delivery address.");
        return;
      }
      selection = { addressId: selectedSaved.id };
    }

    setSubmitting(true);
    setPhase("submitting");
    try {
      const payload = buildCheckoutPayload({
        selection,
        deliveryMethod,
        paymentMethod,
        couponCode: cart?.coupon?.applied ? cart.coupon.code : undefined,
        demoItems: demoLines.map(({ productId, quantity }) => ({ productId, quantity })),
        idempotencyKey: idempotencyKeyRef.current,
      });
      const order = await createOrder(payload);
      // Server cleared the cart transactionally — resync badge/counts.
      void clearCart();

      if (paymentMethod === "sslcommerz") {
        setPhase("redirecting");
        // The confirmation page shows the exact order total from the server
        // before the customer chooses to open hosted checkout.
        router.push(`/order-confirmation?orderId=${encodeURIComponent(order.publicOrderNo)}&payment=continue`);
        return;
      }
      router.push(`/order-confirmation?orderId=${encodeURIComponent(order.publicOrderNo)}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn’t place your order. Please retry.");
      setSubmitting(false);
      setPhase("idle");
    }
  }

  async function onApplyCoupon(ev: FormEvent) {
    ev.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setCouponBusy(true);
    await applyCoupon(code);
    setCouponBusy(false);
  }

  if (sessionPending || !hydrated) {
    return (
      <Container className="py-12">
        <div className="mx-auto max-w-4xl">
          <CheckoutSkeleton />
        </div>
      </Container>
    );
  }

  if (!signedIn) {
    return (
      <Container className="py-12">
        <EmptyState
          title="Sign in to check out"
          description="Orders are placed from your account’s server cart. Sign in and your guest cart items will be merged automatically."
          action={<Link href="/login?callbackUrl=/checkout" className={buttonClasses("primary")}>Sign In</Link>}
          secondaryAction={<Link href="/cart" className={buttonClasses("outline")}>Back to Cart</Link>}
        />
      </Container>
    );
  }

  if (nonCustomer) {
    return (
      <Container className="py-12">
        <EmptyState
          title="Customer accounts only"
          description="Checkout and ordering are available for customer accounts. Please sign in with a customer account to place an order."
          action={<Link href="/shop" className={buttonClasses("primary")}>Continue Shopping</Link>}
        />
      </Container>
    );
  }

  if (lines.length === 0) {
    return (
      <Container className="py-12">
        <EmptyState title="Your cart is empty"
          description="Add some groceries before heading to checkout."
          action={<Link href="/shop" className={buttonClasses("primary")}>Explore Groceries</Link>} />
      </Container>
    );
  }

  const deliveryOptions: { id: ServerDeliveryMethod; icon: typeof Truck; title: string; note: string }[] = [
    { id: "standard", icon: Truck, title: "Standard Delivery", note: "Fee confirmed in your order total when the order is placed" },
    { id: "express", icon: Zap, title: "Express Delivery", note: "Faster delivery when available — fee confirmed at placement" },
  ];

  const optionCard = (active: boolean) =>
    cx("flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:outline-2 focus-within:outline-forest",
      active ? "border-brand bg-softlime/40 ring-1 ring-brand/30" : "border-line bg-white hover:border-brand/60");

  const radioCard = (active: boolean) =>
    cx("flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:outline-2 focus-within:outline-forest",
      active ? "border-brand bg-softlime/40 ring-1 ring-brand/30" : "border-line bg-white hover:border-brand/60");

  const subtotalPoisha =
    (cart?.subtotalPoisha ?? 0) +
    demoLines.filter((line) => line.purchasable).reduce((sum, line) => sum + line.lineSubtotalPoisha, 0);
  const subtotal = poishaToTaka(subtotalPoisha);
  const discount = cart ? poishaToTaka(cart.discountPoisha) : 0;
  const appliedCoupon = cart?.coupon ?? null;

  return (
    <Container className="py-8 md:py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-col gap-4">
          <Link href="/cart" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to Cart
          </Link>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">Checkout</h1>
              <p className="mt-1 text-muted">Where should we deliver your groceries?</p>
            </div>
            <CheckoutStepper current={1} />
          </div>
        </div>

        {unavailableLines.length > 0 && (
          <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-error">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {unavailableLines.length} item{unavailableLines.length === 1 ? " is" : "s are"} currently unavailable (
              {unavailableLines.map((l) => `${l.name}: ${REASON_LABELS[l.unavailableReason ?? ""] ?? "Unavailable"}`).join("; ")}).
              Please remove unavailable items in your cart before placing this order.
            </span>
          </p>
        )}

        {(submitError || actionError) && (
          <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-error">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> {submitError ?? actionError}
          </p>
        )}

        <form onSubmit={placeOrder} noValidate className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-6 lg:col-span-7">
            {/* Delivery details */}
            <section aria-labelledby="delivery-heading" className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6">
              <h2 id="delivery-heading" className="font-headline text-headline-sm text-forest">Delivery Details</h2>

              {addressesError && <p role="alert" className="mt-3 text-sm text-error">{addressesError} You can still enter a new address below.</p>}

              {addresses && addresses.length > 0 && (
                <div className="mt-4 flex flex-col gap-3" role="radiogroup" aria-label="Saved delivery addresses">
                  {addresses.map((a) => (
                    <label key={a.id} className={radioCard(!useNewAddress && selectedAddressId === a.id)}>
                      <input type="radio" name="savedAddress" checked={!useNewAddress && selectedAddressId === a.id}
                        onChange={() => { setSelectedAddressId(a.id); setUseNewAddress(false); }}
                        className="mt-1 size-4 shrink-0 accent-[#2e7655]" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-forest">
                          {a.label ?? "Address"}
                          {a.isDefault && <Badge variant="success">Default</Badge>}
                        </span>
                        <span className="block text-sm text-muted">{a.name} · {a.phone}</span>
                        <span className="block text-sm text-muted">{formatSavedAddress(a)}</span>
                      </span>
                    </label>
                  ))}
                  <label className={radioCard(useNewAddress)}>
                    <input type="radio" name="savedAddress" checked={useNewAddress}
                      onChange={() => setUseNewAddress(true)}
                      className="mt-1 size-4 shrink-0 accent-[#2e7655]" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-forest">Use a new address</span>
                      <span className="block text-sm text-muted">Used for this order only — it isn’t added to your address book.</span>
                    </span>
                  </label>
                </div>
              )}

              {inlineAddress && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input label="Recipient Name" required error={errors.name} autoComplete="name"
                    value={form.name} onChange={(e) => set("name")(e.target.value)} placeholder="Recipient’s full name" />
                  <Input label="Phone Number" required error={errors.phone} type="tel" inputMode="tel" autoComplete="tel"
                    value={form.phone} onChange={(e) => set("phone")(e.target.value)} placeholder="01XXXXXXXXX" />
                  <Input label="Street Address" required error={errors.street} autoComplete="street-address"
                    value={form.street} onChange={(e) => set("street")(e.target.value)} placeholder="House / road / building" />
                  <Input label="Apartment / Floor / House" hint="Optional"
                    value={form.apartment} onChange={(e) => set("apartment")(e.target.value)} placeholder="Apartment, floor, or house no." />
                  <Input label="Area / Locality" hint="Optional"
                    value={form.area} onChange={(e) => set("area")(e.target.value)} placeholder="e.g. Dhanmondi" />
                  <div className="space-y-1.5">
                    <Label htmlFor="city" required>City</Label>
                    <select id="city" required value={form.city} onChange={(e) => set("city")(e.target.value)}
                      className={selectClasses}>
                      {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      {!CITIES.includes(form.city as (typeof CITIES)[number]) && form.city && <option>{form.city}</option>}
                    </select>
                  </div>
                  <Input label="Postal Code" hint="Optional" inputMode="numeric" autoComplete="postal-code"
                    value={form.postalCode} onChange={(e) => set("postalCode")(e.target.value)} placeholder="e.g. 1205" />
                  <div className="sm:col-span-2">
                    <Textarea label="Delivery Instructions" hint="Optional" rows={2}
                      value={form.notes} onChange={(e) => set("notes")(e.target.value)}
                      placeholder="Please call upon arrival at the main gate." />
                  </div>
                </div>
              )}

              {coverage && (
                <p role="status" className="mt-3 text-sm text-muted">
                  {coverage.covered
                    ? `Delivery is available in ${coverage.matchedArea ?? "this area"}.`
                    : coverage.configured
                      ? "Delivery may not be available for this area — the server will confirm when you place the order."
                      : "Delivery coverage isn’t configured yet — the server will confirm availability when you place the order."}
                </p>
              )}
            </section>

            {/* Delivery method */}
            <fieldset className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6">
              <legend className="float-left mb-4 w-full font-headline text-headline-sm text-forest">Delivery Method</legend>
              <div className="clear-both flex flex-col gap-3">
                {deliveryOptions.map(({ id, icon: Icon, title, note }) => (
                  <label key={id} className={optionCard(deliveryMethod === id)}>
                    <input type="radio" name="delivery" value={id} checked={deliveryMethod === id}
                      onChange={() => setDeliveryMethod(id)} className="mt-1 size-4 shrink-0 accent-[#2e7655]" />
                    <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-forest">{title}</span>
                      <span className="block text-sm text-muted">{note}</span>
                    </span>
                    <span className="text-sm font-semibold text-brand">At order total</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Payment method */}
            <fieldset className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6">
              <legend className="float-left mb-4 w-full font-headline text-headline-sm text-forest">Payment Method</legend>
              <div className="clear-both flex flex-col gap-3">
                <label className={optionCard(paymentMethod === "sslcommerz")}>
                  <input type="radio" name="payment" value="sslcommerz" checked={paymentMethod === "sslcommerz"}
                    onChange={() => setPaymentMethod("sslcommerz")} className="mt-1 size-4 shrink-0 accent-[#2e7655]" />
                  <CreditCard className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-forest">Pay Online with SSLCommerz</span>
                    <span className="block text-sm text-muted">Securely pay using supported payment methods.</span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {["SSLCommerz", "Visa", "Mastercard", "Mobile Financial Services", "Internet Banking"].map((b) => (
                        <span key={b} className="rounded-full border border-line bg-cream px-2 py-0.5 text-[11px] font-semibold text-forest">{b}</span>
                      ))}
                    </span>
                    <span className="mt-2 block text-xs text-muted">
                      After placing the order you’ll continue to the SSLCommerz hosted payment page.
                      Your order is confirmed as paid only after the gateway verifies payment server-side.
                    </span>
                  </span>
                </label>

                <label className={optionCard(paymentMethod === "cod")}>
                  <input type="radio" name="payment" value="cod" checked={paymentMethod === "cod"}
                    disabled={hasDemoItems}
                    onChange={() => setPaymentMethod("cod")} className="mt-1 size-4 shrink-0 accent-[#2e7655]" />
                  <Banknote className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-forest">Cash on Delivery</span>
                    <span className="block text-sm text-muted">
                      {hasDemoItems ? "Unavailable when sample items are in the cart." : "Pay when your groceries arrive."}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-brand">No extra fee</span>
                </label>
              </div>
            </fieldset>
          </div>

          {/* Order summary + final action (server cart totals) */}
          <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-24">
            <section aria-label="Order summary" className="rounded-lg border border-line bg-white p-5 shadow-sm">
              <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm text-forest">
                <BadgePercent className="size-5 text-brand" aria-hidden="true" /> Your Order
              </h2>

              <ul className="mt-4 flex flex-col divide-y divide-line">
                {lines.map((l) => (
                  <li key={l.productId} className="flex items-center gap-3 py-2.5">
                    <img src={l.image ?? PRODUCT_IMAGE_FALLBACK} alt={l.name} loading="lazy" decoding="async"
                      className="size-12 shrink-0 rounded-md bg-cream object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-forest">{l.name}</p>
                      {l.isDemo && <Badge variant="neutral">Sample</Badge>}
                      <p className="text-xs text-muted tabular-nums">
                        {l.unit} × {l.quantity} · {formatPrice(poishaToTaka(l.pricePoisha))}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-forest tabular-nums">
                      {formatPrice(poishaToTaka(l.lineSubtotalPoisha))}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-col gap-4">
                {!hasGenuineItems ? (
                  <p className="text-sm text-muted">Coupons apply to genuine catalogue items only.</p>
                ) : <form onSubmit={onApplyCoupon} className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <label htmlFor="checkout-coupon" className="sr-only">Coupon code</label>
                    <input id="checkout-coupon" value={appliedCoupon ? appliedCoupon.code : couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon code" disabled={Boolean(appliedCoupon) || couponBusy}
                      className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:bg-cream" />
                    {appliedCoupon ? (
                      <button type="button" onClick={() => { void removeCoupon(); }} disabled={couponBusy} aria-label="Remove coupon"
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
                </form>}

                <dl className="flex flex-col gap-2 border-t border-line pt-4 text-muted">
                  <div className="flex items-center justify-between text-sm tabular-nums">
                    <dt>Subtotal</dt><dd className="text-forest">{formatPrice(subtotal)}</dd>
                  </div>
                  {discount > 0 && (
                    <div className="flex items-center justify-between text-sm tabular-nums text-brand">
                      <dt>Coupon Discount</dt><dd>−{formatPrice(discount)}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm tabular-nums">
                    <dt>Delivery Fee</dt><dd className="text-forest">Calculated at checkout</dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between border-t border-line pt-4">
                  <span className="font-headline text-title-md text-forest">Subtotal (excl. delivery)</span>
                  <span className="text-lg font-bold text-forest tabular-nums" aria-live="polite">
                    {formatPrice(subtotal - discount)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3">
                <button type="submit" disabled={submitting || unavailableLines.length > 0} aria-busy={submitting}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest px-6 text-base font-semibold text-white shadow-md transition-[transform,background-color] duration-state-change ease-state-change hover:-translate-y-0.5 hover:bg-brand active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:pointer-events-none disabled:opacity-60">
                  {submitting
                    ? <><Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      {phase === "redirecting" ? "Opening payment summary…" : "Placing your order…"}</>
                     : <>{paymentMethod === "sslcommerz" ? "Place Order & Review Payment" : "Place Order"}
                      <Lock className="size-4" aria-hidden="true" /></>}
                </button>
                <p className="flex items-start gap-1.5 text-xs text-muted">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  Prices and totals are confirmed by the server when your order is placed.
                  Online payment is verified server-side — never from this browser alone.
                </p>
              </div>
            </section>
          </div>
        </form>
      </div>
    </Container>
  );
}
