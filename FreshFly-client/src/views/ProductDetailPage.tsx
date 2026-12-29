"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { notFound } from "next/navigation";
import { useCart } from "../lib/cart-context";
import { formatPrice } from "../lib/shop-data";
import { Icon } from "../components/ui/Icon";
import { Container } from "../components/ui/Container";
import { ErrorState } from "../components/ui/ErrorState";
import { ProductDetailsSkeleton } from "../components/ui/Skeletons";
import { ProductBreadcrumb } from "../components/product/ProductBreadcrumb";
import { ProductGallery } from "../components/product/ProductGallery";
import { ProductPurchasePanel } from "../components/product/ProductPurchasePanel";
import { DeliveryStoreCards } from "../components/product/DeliveryStoreCards";
import { ProductTabs } from "../components/product/ProductTabs";
import { FrequentlyBoughtTogether } from "../components/product/FrequentlyBoughtTogether";
import { RelatedProducts } from "../components/product/RelatedProducts";
import type { ProductDetail, Review } from "../components/product/data";
import {
  buildProductDetail, categoryNameById, fetchCategories, fetchProductDetail,
  fetchProductReviews, fetchProducts, fetchStores, toProduct, toReview,
  type ProductDetailDto, type StoreDto,
} from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { cx } from "../lib/cx";
import type { Product } from "../lib/shop-data";

/**
 * Product detail (Step 03A) — real API data:
 *   GET /api/v1/products/:slug        (detail + relatedIds)
 *   GET /api/v1/products/:slug/reviews
 *   GET /api/v1/products?sort=recommended (bundle + related picks, excluding this product)
 *   GET /api/v1/categories, GET /api/v1/stores (display names / store card)
 * Unit/quantity state is shared by the purchase panel and the mobile sticky
 * bar. Add-to-cart/wishlist use the server cart via CartProvider (Step 03B).
 */
export function ProductDetailPage({ slug }: { slug: string }) {
  const { addItem } = useCart();
  const [detailDto, setDetailDto] = useState<ProductDetailDto | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [bundle, setBundle] = useState<Product[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [store, setStore] = useState<StoreDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFoundError, setNotFoundError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const timerRef = useRef<number | null>(null);

  const loadReviews = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const { items } = await fetchProductReviews(slug, { page: 1, limit: 20 }, signal);
        setReviews(items.map(toReview));
        setReviewsError(null);
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "ABORTED") return;
        setReviewsError(err instanceof Error ? err.message : "Couldn’t load reviews.");
      }
    },
    [slug],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [dto, cats] = await Promise.all([
          fetchProductDetail(slug, controller.signal),
          fetchCategories(controller.signal),
        ]);
        if (cancelled) return;
        const names = categoryNameById(cats);
        const catName = names.get(dto.categoryId) ?? "";
        setDetailDto(dto);
        setCategoryName(catName);
        const product = toProduct(dto, names);

        // Reviews are secondary: failure here must not block the product itself.
        void loadReviews(controller.signal);

        // Bundle = this product + next two recommended; related = following picks.
        const picks = await fetchProducts({ sort: "recommended", page: 1, limit: 12 }, controller.signal)
          .catch(() => null);
        if (!cancelled && picks) {
          const others = picks.items
            .map((d) => toProduct(d, names))
            .filter((p) => p.id !== product.id);
          setBundle([product, ...others.slice(0, 2)]);
          setRelated(others.slice(2, 6));
        }

        // Store card details (public list is verified-only; search by slug-bearing name).
        const storeName = dto.storeName ?? dto.storeSlug ?? "";
        if (storeName) {
          const found = await fetchStores({ q: storeName, page: 1, limit: 5 }, controller.signal).catch(() => null);
          if (!cancelled && found) {
            setStore(found.items.find((s) => s.slug === dto.storeSlug) ?? found.items[0] ?? null);
          }
        }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
          setNotFoundError(true);
          return;
        }
        setError(err instanceof Error ? err.message : "Couldn’t load this product.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [slug, retryNonce, loadReviews]);

  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [unitIdx, setUnitIdx] = useState(0);

  if (notFoundError) notFound();

  if (error) {
    return (
      <Container className="py-12">
        <ErrorState
          title="Couldn’t load this product"
          message={error}
          onRetry={() => setRetryNonce((n) => n + 1)}
        />
      </Container>
    );
  }

  if (!detailDto) {
    return (
      <Container className="py-8">
        <div aria-busy="true" aria-label="Loading product">
          <ProductDetailsSkeleton />
        </div>
      </Container>
    );
  }

  const names = new Map([[detailDto.categoryId, categoryName]]);
  const product = toProduct(detailDto, names);
  const detail: ProductDetail = { ...buildProductDetail(detailDto, categoryName), reviews };
  const title = product.name;
  const unit = detail.units[unitIdx] ?? detail.units[0];

  const onAdd = async () => {
    const ok = await addItem(product.id, qty);
    if (!ok) return;
    setJustAdded(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setJustAdded(false), 2500);
  };

  return (
    // Bottom padding leaves room for the mobile sticky add-to-cart bar.
    <div className="pb-20 lg:pb-0">
      <ProductBreadcrumb product={product} />

      <section className="py-gutter-lg md:py-gutter-xl">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-gutter-xl px-gutter-md lg:grid-cols-12 md:px-gutter-xl">
          <div className="lg:col-span-6">
            <ProductGallery productId={product.id} productName={title} images={detail.gallery} />
          </div>

          <div className="flex flex-col gap-gutter-lg lg:col-span-6">
            <ProductPurchasePanel
              product={product}
              detail={detail}
              unit={unit}
              unitIdx={unitIdx}
              onUnitChange={setUnitIdx}
              qty={qty}
              onQtyChange={setQty}
              onAdd={onAdd}
              justAdded={justAdded}
            />
            <DeliveryStoreCards product={product} store={store} />
          </div>
        </div>
      </section>

      <ProductTabs
        product={product}
        detail={detail}
        reviewsError={reviewsError}
        onReviewCreated={() => {
          void loadReviews();
          setRetryNonce((n) => n + 1);
        }}
      />

      <FrequentlyBoughtTogether items={bundle} copy={detail.bundleCopy} />

      <RelatedProducts products={related} />

      {/* Sticky mobile add-to-cart bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-gutter-md border-t border-outline-variant bg-surface-container-low/95 px-gutter-md py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="min-w-0">
          <p className="truncate font-title text-label-lg text-deep-forest-green">{title}</p>
          <p className="font-headline text-headline-sm text-primary tabular-nums">
            {formatPrice(unit.price)}{" "}
            {unit.orig && (
              <span className="font-body text-body-sm text-on-surface-variant line-through">
                {formatPrice(unit.orig)}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          disabled={!product.inStock}
          onClick={onAdd}
          className={cx(
            "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-5 font-label text-label-lg text-on-primary shadow-sm transition-[transform,background-color] duration-state-change hover:bg-deep-forest-green active:scale-95 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500",
            justAdded ? "bg-deep-forest-green" : "bg-primary",
          )}
        >
          {justAdded ? (
            <>
              <Icon name="check_circle" className="animate-cart-added text-title-md" />
              <span>Added!</span>
            </>
          ) : (
            <>
              <Icon name="add_shopping_cart" className="text-title-md" />
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
