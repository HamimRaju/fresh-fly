import { Icon } from "../ui/Icon";

const FILLED = { fontVariationSettings: "'FILL' 1" } as const;

/** Five-star rating row (Material Symbols, filled/half/outline). */
export function ProductStars({ value, className = "" }: { value: number; className?: string }) {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <span className={`flex items-center gap-0.5 ${className}`} aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => {
        if (i < full) return <Icon key={i} name="star" className="text-title-md" style={FILLED} />;
        if (i === full && half) return <Icon key={i} name="star_half" className="text-title-md" style={FILLED} />;
        return <Icon key={i} name="star" className="text-title-md" />;
      })}
    </span>
  );
}
