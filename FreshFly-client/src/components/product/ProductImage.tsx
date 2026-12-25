"use client";

import { useState } from "react";
import { cx } from "../../lib/cx";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  onClick?: () => void;
}

/** Shared non-recursive fallback for uploaded and local catalogue images. */
export function ProductImage({ src, alt, className, loading = "lazy", onClick }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = !src || failedSrc === src;

  if (failed) {
    return (
      <span
        role="img"
        aria-label={`${alt} image unavailable`}
        onClick={onClick}
        className={cx(
          "flex items-center justify-center overflow-hidden bg-surface-container-low px-2 text-center text-label-sm text-on-surface-variant",
          className,
        )}
      >
        <span>Product photo unavailable</span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onClick={onClick}
      onError={() => setFailedSrc(src ?? "")}
    />
  );
}
