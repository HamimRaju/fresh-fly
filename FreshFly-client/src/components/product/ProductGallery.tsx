"use client";

import { useEffect, useState } from "react";
import { useCart } from "../../lib/cart-context";
import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";
import type { GalleryImage } from "./data";
import { ProductImage } from "./ProductImage";

/**
 * Product image gallery with thumbnails, wishlist toggle, and the
 * fullscreen lightbox from the approved Stitch design.
 */
export function ProductGallery({
  productId,
  productName,
  images,
}: {
  productId: string;
  productName: string;
  images: GalleryImage[];
}) {
  const { wishlist, toggleWishlist } = useCart();
  const wished = !!wishlist[productId];

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const active = images[activeIdx] ?? images[0];

  // Escape closes the lightbox (the overlay is not a native <dialog>).
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  return (
    <div className="flex flex-col gap-gutter-md lg:sticky lg:top-24">
      <div className="group relative aspect-square overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low shadow-sm">
        <ProductImage
          src={active.src}
          alt={active.alt}
          onClick={active.src ? () => setLightboxOpen(true) : undefined}
          className="h-full w-full cursor-zoom-in object-cover"
        />

        {/* Discount/branding slot is handled by the info panel; caption pill here */}
        <div className="absolute bottom-4 left-4 rounded-full border border-outline-variant bg-surface-container-low/90 px-3 py-1.5 backdrop-blur-sm">
          <span className="font-label text-label-sm text-deep-forest-green">{active.caption}</span>
        </div>

        {/* Gallery controls: wishlist, zoom, fullscreen */}
        <div className="absolute top-4 right-4 flex flex-col gap-2">
          <button
            type="button"
            aria-pressed={wished}
            aria-label={`${wished ? "Remove" : "Add"} ${productName} ${wished ? "from" : "to"} wishlist`}
            onClick={() => toggleWishlist(productId)}
            className={cx(
              "flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low/95 shadow-sm transition-colors duration-state-change",
              wished ? "text-error" : "text-on-surface-variant hover:text-error",
            )}
          >
            <Icon
              name="favorite"
              className="text-title-md"
              style={wished ? { fontVariationSettings: "'FILL' 1" } : undefined}
            />
          </button>
          <button
            type="button"
            aria-label="Zoom product image"
            onClick={() => setLightboxOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low/95 text-deep-forest-green shadow-sm transition-colors duration-state-change hover:bg-primary-container"
          >
            <Icon name="zoom_in" className="text-title-md" />
          </button>
          <button
            type="button"
            aria-label="Open fullscreen gallery"
            onClick={() => setLightboxOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low/95 text-deep-forest-green shadow-sm transition-colors duration-state-change hover:bg-primary-container"
          >
            <Icon name="fullscreen" className="text-title-md" />
          </button>
        </div>
      </div>

      {/* Thumbnails: horizontal scroll on mobile, 4-col grid up */}
      <div
        role="group"
        aria-label="Product angle thumbnails"
        className="no-scrollbar flex gap-gutter-sm overflow-x-auto pb-1 sm:grid sm:grid-cols-4"
      >
        {images.map((img, i) => {
          const isActive = i === activeIdx;
          return (
            <button
              key={img.caption}
              type="button"
              aria-pressed={isActive}
              aria-label={`View ${img.alt}`}
              onClick={() => setActiveIdx(i)}
              className={cx(
                "aspect-square shrink-0 overflow-hidden rounded-lg bg-surface-container-low transition-transform duration-state-change hover:-translate-y-0.5 sm:w-auto",
                "w-20",
                isActive ? "border-2 border-primary shadow-sm" : "border border-outline-variant opacity-80 hover:opacity-100",
              )}
            >
              <ProductImage src={img.src} alt={`${img.caption} thumbnail`} className="h-full w-full object-cover" />
            </button>
          );
        })}
      </div>

      {/* Fullscreen gallery lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product image fullscreen preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/80 p-gutter-md backdrop-blur-sm"
        >
          <div className="relative flex w-full max-w-2xl flex-col gap-gutter-sm rounded-xl bg-surface-container-low p-gutter-md shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-headline text-title-md text-deep-forest-green">{productName}</span>
              <button
                type="button"
                aria-label="Close fullscreen gallery"
                onClick={() => setLightboxOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface text-deep-forest-green hover:bg-primary-container"
              >
                <Icon name="close" className="text-title-md" />
              </button>
            </div>
            <div className="aspect-square overflow-hidden rounded-lg bg-surface">
              <ProductImage src={active.src} alt={`${productName} fullscreen preview`} className="h-full w-full object-cover" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
