"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";

/**
 * FormField / PasswordField / InlineError — implemented from the
 * "Authentication UI States" spec (sections A/B): 44px height, 1px borders,
 * 6px radius, visible focus rings, error icon + copy (never color alone).
 * The generic ui/Input is intentionally not reused here: it uses neutral
 * tokens, while auth screens use the exact Stitch surface/outline tokens.
 */

const inputClasses =
  "w-full h-11 rounded-md bg-surface-container-low text-on-surface font-body text-body-md placeholder:text-on-surface-variant transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-surface disabled:text-on-surface-variant disabled:opacity-75 disabled:cursor-not-allowed";

function borderClasses(error?: string) {
  return error ? "border border-error" : "border border-outline-variant";
}

/** Icon + concise error copy below the field (spec section B). */
export function InlineError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="font-body text-body-sm text-error flex items-center gap-1.5">
      <Icon name="error" className="text-title-md shrink-0" />
      <span>{message}</span>
    </p>
  );
}

interface FieldLabelProps {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
  optional?: boolean;
  disabled?: boolean;
}

function FieldLabel({ htmlFor, children, required, optional, disabled }: FieldLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cx(
        "font-label text-label-md",
        disabled ? "text-on-surface-variant" : "text-on-surface",
      )}
    >
      {children}
      {required && (
        <span className="text-error" aria-hidden="true">
          {" "}
          *
        </span>
      )}
      {optional && <span className="font-body text-body-sm text-on-surface-variant"> (optional)</span>}
    </label>
  );
}

export interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  /** Helper text shown under the field when there is no error. */
  hint?: ReactNode;
}

export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(function FormField(
  { label, required, optional, error, hint, id, className, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={fieldId} required={required} optional={optional} disabled={disabled}>
        {label}
      </FieldLabel>
      <input
        ref={ref}
        id={fieldId}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(inputClasses, "px-3.5", borderClasses(error), className)}
        {...rest}
      />
      {hint && (
        <p id={hintId} className="font-body text-body-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && <InlineError id={errorId} message={error} />}
    </div>
  );
});

export interface PasswordFieldProps extends Omit<FormFieldProps, "type"> {
  /** Accessible name for the show/hide toggle, e.g. "password". */
  toggleLabel?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { label, toggleLabel, error, hint, id, className, disabled, required, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  const [visible, setVisible] = useState(false);
  const noun = toggleLabel ?? "password";

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={fieldId} required={required} disabled={disabled}>
        {label}
      </FieldLabel>
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? "text" : "password"}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(inputClasses, "pl-3.5 pr-11", borderClasses(error), className)}
          {...rest}
        />
        <button
          type="button"
          aria-label={visible ? `Hide ${noun}` : `Show ${noun}`}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((v) => !v)}
          className="w-9 h-9 rounded text-on-surface-variant hover:text-deep-forest-green flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} className="text-title-md" />
        </button>
      </div>
      {hint && (
        <p id={hintId} className="font-body text-body-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && <InlineError id={errorId} message={error} />}
    </div>
  );
});
