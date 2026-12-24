import { cx } from "../../lib/cx";
import type { AccountRole } from "../../lib/auth-validation";
import { InlineError } from "./FormField";

/**
 * RoleSelector from the register screen / UI-states spec (section B):
 * selected card gets primary border + primary-container tint; the
 * missing-selection state gets error-tinted borders + inline error.
 *
 * NOTE: the selected role is presentation/choice state only — it is not
 * sent to the server. Per docs/AUTHENTICATION.md the server is the source
 * of truth for roles; client-supplied role claims must never be trusted.
 */
const options: Array<{ value: AccountRole; description: string }> = [
  { value: "Normal User", description: "Shop groceries and manage your orders." },
  { value: "Store Manager", description: "Manage your store, products, and orders." },
];

interface RoleSelectorProps {
  value: AccountRole | null;
  onChange: (role: AccountRole) => void;
  error?: string;
}

export function RoleSelector({ value, onChange, error }: RoleSelectorProps) {
  return (
    <fieldset className="flex flex-col gap-1.5 pt-1">
      <legend className="font-label text-label-md text-on-surface mb-1">
        Account Type{" "}
        <span className="text-error" aria-hidden="true">
          *
        </span>
      </legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm" role="radiogroup" aria-label="Account Type">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              className={cx(
                "cursor-pointer rounded-md border bg-surface-container-low p-3 flex items-start gap-2.5 transition-colors duration-state-change",
                selected
                  ? "border-primary bg-primary-container/35"
                  : error
                    ? "border-error/70 hover:border-primary/60"
                    : "border-outline-variant hover:border-primary/60",
              )}
            >
              <input
                type="radio"
                name="accountRole"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                aria-invalid={error ? true : undefined}
                className="mt-0.5 text-primary border-outline-variant focus:ring-primary/20"
              />
              <span className="flex flex-col">
                <span className="font-label text-label-lg text-deep-forest-green">{option.value}</span>
                <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <InlineError id="account-role-error" message={error} />}
    </fieldset>
  );
}
