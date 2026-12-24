import type { CSSProperties } from "react";

/** Material Symbols icon (merged from freshfly-nextjs/components/ui/Icon.tsx). */
export function Icon({
  name,
  className = "",
  style,
}: {
  name: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true" style={style}>
      {name}
    </span>
  );
}
