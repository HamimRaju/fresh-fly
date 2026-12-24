"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { Product } from "../../lib/shop-data";
import { cx } from "../../lib/cx";
import { ProductStars } from "./ProductStars";
import type { ProductDetail } from "./data";
import { postProductReview } from "../../lib/catalogue";
import { ApiClientError } from "../../lib/api-client";
import { useSession } from "../../lib/auth-client";

type TabKey = "description" | "specifications" | "reviews";

/** Product information tabs (description / specifications / reviews) — real API data (Step 03A). */
export function ProductTabs({ product, detail, reviewsError, onReviewCreated }: {
  product: Product;
  detail: ProductDetail;
  reviewsError?: string | null;
  onReviewCreated?: () => void;
}) {
  const [tab, setTab] = useState<TabKey>("description");
  const reviews = detail.reviews ?? [];
  const rating = detail.rating;
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);

  const [formOpen, setFormOpen] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitDone, setSubmitDone] = useState(false);

  async function onSubmitReview(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      await postProductReview(product.id, {
        rating: ratingInput,
        comment: comment.trim() || undefined,
      });
      setSubmitDone(true);
      setFormOpen(false);
      setComment("");
      onReviewCreated?.();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "CONFLICT") {
        setSubmitError("You have already reviewed this product.");
      } else if (err instanceof ApiClientError && err.isUnauthorized) {
        setSubmitError("Please sign in to write a review.");
      } else {
        setSubmitError(err instanceof Error ? err.message : "Couldn’t submit your review. Please retry.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const tabBtn = (key: TabKey) =>
    cx(
      "shrink-0 border-b-2 px-5 py-3 font-headline text-title-md transition-colors",
      tab === key ? "border-primary text-deep-forest-green" : "border-transparent text-on-surface-variant hover:text-deep-forest-green",
    );

  const specRows: Array<[string, string]> = [
    ["Product", product.name],
    ["Category", product.category || "—"],
    ["Unit", product.unit],
    ...(detail.sku ? [["SKU", detail.sku] as [string, string]] : []),
    ["Store", product.store],
    ["Availability", product.inStock ? "In Stock" : "Out of Stock"],
    ...(detail.badges?.length ? [["Badges", detail.badges.join(", ")] as [string, string]] : []),
  ];

  return (
    <section id="product-tabs" className="border-y border-outline-variant bg-surface-container-low py-gutter-xl">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        {/* Tab bar */}
        <div
          role="tablist"
          aria-label="Product information tabs"
          className="no-scrollbar mb-gutter-lg flex items-center gap-gutter-sm overflow-x-auto border-b border-outline-variant"
        >
          <button type="button" role="tab" aria-selected={tab === "description"} onClick={() => setTab("description")} className={tabBtn("description")}>
            Description
          </button>
          <button type="button" role="tab" aria-selected={tab === "specifications"} onClick={() => setTab("specifications")} className={tabBtn("specifications")}>
            Specifications
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reviews"}
            onClick={() => setTab("reviews")}
            className={cx(tabBtn("reviews"), "inline-flex items-center gap-2")}
          >
            <span>Reviews</span>
            <span className="rounded-full border border-outline-variant bg-surface px-2 py-0.5 font-label text-label-sm tabular-nums">
              {rating?.count ?? 0}
            </span>
          </button>
        </div>

        {/* Description */}
        {tab === "description" && (
          <div className="flex flex-col gap-gutter-md">
            <p className="max-w-3xl font-body text-body-md leading-relaxed text-pretty text-on-surface-variant">
              {detail.description}
            </p>
            {detail.nutrition && detail.nutrition.length > 0 && (
              <div className="max-w-md rounded-xl border border-outline-variant bg-surface p-gutter-lg">
                <span className="font-label text-label-sm uppercase tracking-wider text-primary">
                  Nutrition
                </span>
                <ul className="mt-2 flex flex-col gap-2 text-body-sm text-on-surface-variant">
                  {detail.nutrition.map((row, i) => (
                    <li
                      key={row.label}
                      className={cx(
                        "flex justify-between pb-1.5",
                        i < detail.nutrition!.length - 1 && "border-b border-outline-variant",
                      )}
                    >
                      <span>{row.label}</span>
                      <strong className="text-deep-forest-green">{row.value}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Specifications */}
        {tab === "specifications" && (
          <div className="max-w-3xl">
            <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container">
                    <th className="px-gutter-md py-3 text-left font-headline text-label-lg uppercase tracking-wider text-deep-forest-green">
                      Attribute
                    </th>
                    <th className="px-gutter-md py-3 text-left font-headline text-label-lg uppercase tracking-wider text-deep-forest-green">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {specRows.map(([label, value]) => (
                    <tr key={label}>
                      <td className="px-gutter-md py-3 text-on-surface-variant">{label}</td>
                      <td
                        className={cx(
                          "px-gutter-md py-3 font-medium",
                          label === "Availability" && product.inStock ? "text-primary" : "text-deep-forest-green",
                        )}
                      >
                        {value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reviews */}
        {tab === "reviews" && (
          <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-12">
            {/* Summary */}
            <div className="flex h-fit flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-lg lg:col-span-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-display text-display-md text-deep-forest-green tabular-nums">
                    {rating?.value ?? "0.0"}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    Based on {rating?.count ?? 0} customer reviews
                  </p>
                </div>
                <ProductStars value={parseFloat(rating?.value ?? "0")} className="text-accent" />
              </div>

              {submitDone && (
                <p role="status" className="font-body text-body-sm text-primary">
                  Thanks — your review was submitted.
                </p>
              )}

              {signedIn ? (
                formOpen ? (
                  <form onSubmit={onSubmitReview} className="flex flex-col gap-3">
                    <div>
                      <span className="font-label text-label-md text-deep-forest-green" id="review-rating-label">
                        Your rating
                      </span>
                      <div className="mt-1 flex gap-1" role="radiogroup" aria-labelledby="review-rating-label">
                        {[1, 2, 3, 4, 5].map((stars) => (
                          <button
                            key={stars} type="button" role="radio" aria-checked={ratingInput === stars}
                            aria-label={`${stars} star${stars > 1 ? "s" : ""}`}
                            onClick={() => setRatingInput(stars)}
                            className={cx(
                              "flex size-9 items-center justify-center rounded-md border text-sm font-semibold tabular-nums transition-colors",
                              stars <= ratingInput
                                ? "border-primary bg-primary-container text-deep-forest-green"
                                : "border-outline-variant bg-surface text-on-surface-variant hover:border-primary",
                            )}
                          >
                            {stars}★
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="block">
                      <span className="font-label text-label-md text-deep-forest-green">Comment (optional)</span>
                      <textarea
                        value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000}
                        placeholder="Share your experience with this product…"
                        className="mt-1 h-auto w-full rounded border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                    </label>
                    {submitError && (
                      <p role="alert" className="font-body text-body-sm text-error">{submitError}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="submit" disabled={submitting} aria-busy={submitting}
                        className="h-11 flex-1 rounded-md bg-primary font-label text-label-lg text-on-primary shadow-sm transition-colors hover:bg-deep-forest-green disabled:opacity-60"
                      >
                        {submitting ? "Submitting…" : "Submit Review"}
                      </button>
                      <button
                        type="button" onClick={() => setFormOpen(false)}
                        className="h-11 rounded-md border border-outline-variant bg-surface px-4 font-label text-label-lg text-deep-forest-green transition-colors hover:bg-primary-container"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setFormOpen(true); setSubmitDone(false); }}
                    className="h-11 w-full rounded-md bg-primary font-label text-label-lg text-on-primary shadow-sm transition-colors hover:bg-deep-forest-green"
                  >
                    Write a Review
                  </button>
                )
              ) : (
                <Link
                  href="/login"
                  className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-label text-label-lg text-on-primary shadow-sm transition-colors hover:bg-deep-forest-green"
                >
                  Sign in to Write a Review
                </Link>
              )}
            </div>

            {/* Review cards */}
            <div className="flex flex-col gap-gutter-md lg:col-span-8">
              {reviewsError ? (
                <p role="alert" className="rounded-xl border border-outline-variant bg-surface p-gutter-lg font-body text-body-md text-on-surface-variant">
                  Couldn’t load reviews. {reviewsError}
                </p>
              ) : reviews.length > 0 ? (
                reviews.map((r) => (
                  <article key={r.id} className="flex flex-col gap-2.5 rounded-xl border border-outline-variant bg-surface p-gutter-md">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-body text-body-sm text-on-surface-variant">{r.date}</p>
                        {r.verifiedPurchase && (
                          <p className="font-body text-body-sm text-primary">Verified purchase</p>
                        )}
                      </div>
                      <ProductStars value={r.rating} className="text-accent" />
                    </div>
                    {r.text && (
                      <p className="font-body text-body-md text-pretty text-on-surface-variant">{r.text}</p>
                    )}
                  </article>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-outline-variant bg-surface p-gutter-lg text-center">
                  <p className="font-headline text-title-md text-deep-forest-green">No reviews yet</p>
                  <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                    Be the first to share your experience with this product.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
