"use client";

import { Minus, Plus } from "lucide-react";
import { cx } from "../../lib/cx";

interface Props {
  name: string;
  quantity: number;
  onChange: (quantity: number) => void;
}

/** Min 1 — removing a line is the separate Remove action (per Stitch cart). */
export function QuantitySelector({ name, quantity, onChange }: Props) {
  const btn =
    "flex h-full w-9 items-center justify-center text-forest transition-colors hover:bg-softlime/60 focus-visible:outline-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-transparent";
  return (
    <div className="inline-flex h-9 items-center rounded-md border border-line bg-cream">
      <button type="button" disabled={quantity <= 1} aria-label={`Decrease quantity of ${name}`}
        onClick={() => onChange(quantity - 1)} className={cx(btn, "rounded-l-md")}>
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span className="w-9 text-center text-sm font-semibold text-forest tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button type="button" aria-label={`Increase quantity of ${name}`}
        onClick={() => onChange(quantity + 1)} className={cx(btn, "rounded-r-md")}>
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
