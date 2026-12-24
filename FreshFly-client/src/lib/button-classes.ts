import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  // Stitch brand tokens (styles/index.css @theme): deep forest green primary.
  primary:
    "bg-forest text-white hover:bg-brand focus-visible:outline-forest disabled:bg-neutral-300",
  secondary:
    "bg-neutral-100 text-neutral-900 hover:bg-neutral-200 focus-visible:outline-neutral-900 disabled:text-neutral-400",
  outline:
    "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 focus-visible:outline-neutral-900 disabled:text-neutral-400",
  ghost:
    "text-neutral-900 hover:bg-neutral-100 focus-visible:outline-neutral-900 disabled:text-neutral-400",
  danger:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600 disabled:bg-red-300",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-6 text-base",
};

/** Shared button classes — reuse for NavLink/Link styled as buttons. */
export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none",
    "motion-safe:active:scale-[0.98]",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}
