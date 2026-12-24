import { Check } from "lucide-react";
import { cx } from "../../lib/cx";

const STEPS = ["Cart", "Delivery", "Payment", "Confirmation"] as const;

/** Progress indicator from the Stitch checkout (current = Delivery). */
export function CheckoutStepper({ current = 1 }: { current?: number }) {
  return (
    <ol aria-label="Checkout progress" className="flex flex-wrap items-center gap-2 sm:gap-3">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3">
            <span className={cx("flex items-center gap-2 text-sm font-semibold",
              active ? "text-forest" : done ? "text-brand" : "text-muted")}>
              <span aria-hidden="true"
                className={cx("flex size-6 items-center justify-center rounded-full text-xs",
                  done ? "bg-brand text-white" : active ? "bg-forest text-white" : "border border-line bg-white text-muted")}>
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={cx(active && "hidden min-[420px]:inline", !active && !done && "hidden sm:inline")}>
                {label}
              </span>
              {active && <span className="sr-only">(current step)</span>}
            </span>
            {i < STEPS.length - 1 && <span aria-hidden="true" className={cx("h-px w-6 sm:w-10", done ? "bg-brand" : "bg-line")} />}
          </li>
        );
      })}
    </ol>
  );
}
