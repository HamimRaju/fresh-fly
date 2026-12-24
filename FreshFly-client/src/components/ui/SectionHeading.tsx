import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";

export interface SectionHeadingProps extends HTMLAttributes<HTMLDivElement> {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  ...rest
}: SectionHeadingProps) {
  return (
    <div className={cx("space-y-2", align === "center" && "text-center", className)} {...rest}>
      {eyebrow && (
        <p className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">{eyebrow}</p>
      )}
      <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl">{title}</h2>
      {description && <p className="max-w-2xl text-neutral-500 sm:text-base">{description}</p>}
    </div>
  );
}
