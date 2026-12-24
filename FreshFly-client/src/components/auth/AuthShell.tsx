import type { ReactNode } from "react";
import Image from "next/image";
import { cx } from "../../lib/cx";

/**
 * Shared split-screen layout of the login/register Stitch screens:
 * quiet editorial brand panel (5 cols) + clean warm-white form panel (7 cols).
 * The shared Navbar/Footer come from the root layout (same as other pages).
 * Brand images use local /stitch assets — the exported lh3.googleusercontent
 * links are session-bound and no longer resolve.
 */

interface AuthShellProps {
  /** Accessible label for the form panel section. */
  panelLabel: string;
  brandImage: string;
  brandImageAlt: string;
  headline: string;
  copy: string;
  /** Form column width: login uses max-w-sm, register max-w-md. */
  formWidthClass?: string;
  /** Compact brand panel on mobile for the taller register form. */
  compactBrand?: boolean;
  children: ReactNode;
}

export function AuthShell({
  panelLabel,
  brandImage,
  brandImageAlt,
  headline,
  copy,
  formWidthClass = "max-w-sm",
  compactBrand = false,
  children,
}: AuthShellProps) {
  return (
    <div className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex items-stretch">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low shadow-sm">
        <section
          aria-label="FreshFly Brand Story"
          className={cx(
            "lg:col-span-5 relative bg-deep-forest-green flex flex-col justify-between p-gutter-lg md:p-gutter-xl",
            compactBrand ? "min-h-40 md:min-h-64 lg:min-h-[720px]" : "min-h-52 md:min-h-72 lg:min-h-[600px]",
          )}
        >
          <Image
            src={brandImage}
            alt={brandImageAlt}
            fill
            priority={false}
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep-forest-green/95 via-deep-forest-green/60 to-deep-forest-green/20"></div>

          <div className="relative z-10">
            <div className="inline-flex items-center px-3 py-1.5 rounded-md bg-surface-container-low/95 border border-outline-variant">
              <Image
                src="/images/freshfly-logo.png"
                alt="FreshFly"
                width={628}
                height={497}
                className="h-7 w-auto block object-contain"
              />
            </div>
          </div>

          <div className="relative z-10 flex flex-col gap-2 pt-gutter-xl">
            <h1 className="font-headline text-headline-md md:text-headline-lg text-white text-balance">
              {headline}
            </h1>
            <p
              className={cx(
                "font-body text-body-md text-white/95 text-pretty max-w-sm",
                compactBrand && "hidden sm:block",
              )}
            >
              {copy}
            </p>
          </div>
        </section>

        <section
          aria-label={panelLabel}
          className="lg:col-span-7 bg-surface-container-low flex items-center justify-center p-gutter-lg md:p-gutter-xl lg:p-section"
        >
          <div className={cx("w-full flex flex-col gap-gutter-md", formWidthClass)}>{children}</div>
        </section>
      </div>
    </div>
  );
}
