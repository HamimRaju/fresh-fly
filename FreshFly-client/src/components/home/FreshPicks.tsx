"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "../ui/Container";
import { ProductCard } from "../shop/ProductCard";
import { ProductCardSkeleton } from "../ui/Skeletons";
import { ErrorState } from "../ui/ErrorState";
import { SectionTitle } from "./SectionTitle";
import {
  categoryNameById, fetchCategories, fetchProducts, toProduct,
} from "../../lib/catalogue";
import type { Product } from "../../lib/shop-data";
import { ApiClientError } from "../../lib/api-client";

/** Fresh Picks — top recommended products from GET /api/v1/products (Step 03A). */
export function FreshPicks() {
  const [picks, setPicks] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [products, cats] = await Promise.all([
          fetchProducts({ sort: "recommended", page: 1, limit: 4 }, controller.signal),
          fetchCategories(controller.signal).catch(() => []),
        ]);
        if (cancelled) return;
        const names = categoryNameById(cats);
        setPicks(products.items.map((d) => toProduct(d, names)));
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load fresh picks.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  return (
    <section className="border-y border-line bg-cream py-16">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle eyebrow="Fresh Picks" title="Fresh Picks for You" description="Discover our most popular everyday essentials." />
          <Link href="/shop" className="inline-flex items-center gap-1.5 font-semibold text-brand transition-transform duration-state-change ease-state-change hover:text-forest active:scale-95 focus-visible:outline-2 focus-visible:outline-forest">
            View All Products <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {error ? (
          <div className="mt-10">
            <ErrorState title="Couldn’t load fresh picks" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
          </div>
        ) : picks == null ? (
          <div aria-busy="true" aria-label="Loading fresh picks" className="mt-10 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : picks.length === 0 ? (
          <p className="mt-10 text-center text-muted">No products available yet — check back soon.</p>
        ) : (
          <div className="mt-10 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {picks.map((p) => <ProductCard key={p.id} product={p} layout="grid" />)}
          </div>
        )}
      </Container>
    </section>
  );
}
