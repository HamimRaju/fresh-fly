"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { Product } from "../../lib/shop-data";
import { Icon } from "../ui/Icon";
import { checkDeliveryCoverage, type StoreDto } from "../../lib/catalogue";
import { ApiClientError } from "../../lib/api-client";

/**
 * Delivery information + store card under the purchase panel (Step 03A).
 * - Availability check calls the real GET /api/v1/delivery/coverage?address=…
 *   and reports its actual result (including "not configured" when the
 *   server has no delivery areas configured — coverage fails closed there).
 * - Store card uses the real public store record when resolved by the detail
 *   page (name, logo, area/city, hours). No rating/location is invented:
 *   fields the API does not provide are simply not shown.
 */

type CoverageState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "done"; covered: boolean; matchedArea: string | null; configured: boolean }
  | { status: "error"; message: string };

function storeInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function DeliveryStoreCards({ product, store }: { product: Product; store?: StoreDto | null }) {
  const [address, setAddress] = useState("Badda, Dhaka 1212");
  const [coverage, setCoverage] = useState<CoverageState>({ status: "idle" });

  const storeName = store?.name ?? product.store;
  const location =
    [store?.address.area, store?.address.city].filter(Boolean).join(", ") || null;
  const shopHref = store?.slug || product.storeSlug
    ? `/shop?stores=${encodeURIComponent(store?.slug ?? product.storeSlug ?? "")}`
    : "/shop";

  async function onCheck(e: FormEvent) {
    e.preventDefault();
    const value = address.trim();
    if (!value) {
      setCoverage({ status: "error", message: "Enter an area or address to check." });
      return;
    }
    setCoverage({ status: "checking" });
    try {
      const result = await checkDeliveryCoverage(value);
      setCoverage({ status: "done", covered: result.covered, matchedArea: result.matchedArea, configured: result.configured });
    } catch (err) {
      setCoverage({
        status: "error",
        message: err instanceof ApiClientError ? err.message : "Couldn’t check delivery coverage. Please retry.",
      });
    }
  }

  const assurances = [
    { icon: "eco", title: "Fresh Quality", copy: "Carefully selected grocery products." },
    { icon: "local_shipping", title: "Reliable Delivery", copy: "Convenient delivery to your doorstep." },
    { icon: "verified_user", title: "Secure Payment", copy: "Safe and convenient checkout options." },
  ];

  return (
    <>
      <div className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm">
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          {assurances.map(({ icon, title, copy }) => (
            <div key={title} className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <Icon name={icon} className="text-title-md" />
              </span>
              <div>
                <h2 className="font-title text-label-lg text-deep-forest-green">{title}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{copy}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={onCheck} className="flex flex-col gap-2 border-t border-outline-variant pt-gutter-sm">
          <label htmlFor="deliveryLocationInput" className="font-label text-label-md text-deep-forest-green">
            Check Delivery Availability
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex flex-1 items-center">
              <Icon
                name="location_on"
                className="pointer-events-none absolute left-3 text-title-md text-on-surface-variant"
              />
              <input
                id="deliveryLocationInput"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter area or postal code"
                className="h-10 w-full rounded border border-outline-variant bg-surface pr-3 pl-9 text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <button
              type="submit"
              disabled={coverage.status === "checking"}
              aria-busy={coverage.status === "checking"}
              className="h-10 shrink-0 rounded border border-outline-variant bg-surface px-4 font-label text-label-md text-deep-forest-green transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
            >
              {coverage.status === "checking" ? "Checking…" : "Check Availability"}
            </button>
          </div>
          {coverage.status === "done" && (
            <p role="status" className="inline-flex items-center gap-1.5 font-body text-body-sm text-primary">
              <Icon name="schedule" className="text-title-md" />
              <span>
                {coverage.covered
                  ? `Delivery is available${coverage.matchedArea ? ` in ${coverage.matchedArea}` : ""} for this area.`
                  : coverage.configured
                    ? "Delivery is not available for this area yet."
                    : "Delivery coverage isn’t configured yet — please check back later."}
              </span>
            </p>
          )}
          {coverage.status === "error" && (
            <p role="alert" className="font-body text-body-sm text-error">
              {coverage.message}
            </p>
          )}
          {coverage.status === "idle" && (
            <p className="font-body text-body-sm text-on-surface-variant">
              Enter your area to check delivery availability.
            </p>
          )}
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md shadow-sm">
        <div className="flex items-center gap-gutter-sm">
          {store?.logo ? (
            <img src={store.logo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-deep-forest-green font-headline text-title-md text-white">
              {storeInitials(storeName)}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-title-md text-deep-forest-green">{storeName}</h2>
              {store && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-container px-2 py-0.5 font-label text-label-sm text-on-primary-container">
                  <Icon name="verified" className="text-body-sm" style={{ fontVariationSettings: "'FILL' 1" }} />
                  Verified Store
                </span>
              )}
            </div>
            {(location || store?.hours) && (
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-body-sm text-on-surface-variant">
                {location && <span>{location}</span>}
                {location && store?.hours && <span>•</span>}
                {store?.hours && <span>{store.hours}</span>}
              </div>
            )}
            {store && !store.isOpen && (
              <p className="mt-0.5 text-body-sm text-on-surface-variant">Currently closed</p>
            )}
          </div>
        </div>

        <Link
          href={shopHref}
          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-4 font-label text-label-md text-deep-forest-green transition-colors duration-state-change hover:bg-primary-container"
        >
          <span>Visit Store</span>
          <Icon name="storefront" className="text-title-md" />
        </Link>
      </div>
    </>
  );
}
