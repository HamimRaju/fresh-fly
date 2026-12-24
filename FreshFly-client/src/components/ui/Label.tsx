import type { LabelHTMLAttributes } from "react";
import { cx } from "../../lib/cx";

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export function Label({ required = false, className, children, ...rest }: LabelProps) {
  return (
    <label className={cx("block text-sm font-medium text-neutral-900", className)} {...rest}>
      {children}
      {required && (
        <span className="ml-1 text-red-600" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}
