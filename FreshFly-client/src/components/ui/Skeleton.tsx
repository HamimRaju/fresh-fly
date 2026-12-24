import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";

export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "animate-pulse rounded-md bg-surface-container motion-reduce:animate-none",
        className,
      )}
      {...rest}
    />
  );
}
