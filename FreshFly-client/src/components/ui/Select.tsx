import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import { Label } from "./Label";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
}

const selectClasses =
  "block h-10 w-full rounded-lg border bg-white px-3 text-sm text-neutral-900 transition-colors focus:outline-2 focus:outline-offset-0 disabled:bg-neutral-50 disabled:text-neutral-400";

/** Select matching Input's field styling (same label/hint/error contract). */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, required, hint, error, className, id, children, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <Label htmlFor={fieldId} required={required}>
          {label}
        </Label>
      )}
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cx(selectClasses, error ? "border-red-500 focus:outline-red-600" : "border-neutral-300 focus:outline-neutral-900", className)}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-sm text-neutral-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
