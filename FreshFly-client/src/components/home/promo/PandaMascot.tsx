import { cx } from "../../../lib/cx";

/**
 * FreshFly panda mascot (inline SVG from the Stitch promo popup).
 * The source duplicated this SVG for the mobile and desktop stage buttons;
 * it is rendered once here and reused by both. Animation classes
 * (.panda-bob, .panda-wave, …) live in app/globals.css — the "mode" class
 * (run / jump-cta / return) is applied by the parent button.
 */
export function PandaMascot({
  signLabel,
  className,
}: {
  signLabel: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 150 135"
      className={cx("panda-bob h-full w-full overflow-visible", className)}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="78" cy="126" rx="34" ry="6" fill="rgba(0,0,0,0.28)" className="panda-shadow" />
      {/* Speed dust puffs (visible when running) */}
      <g className="panda-dust" fill="#DDF0C8">
        <circle cx="32" cy="118" r="4" />
        <circle cx="22" cy="114" r="2.8" />
        <circle cx="15" cy="120" r="2" />
      </g>
      {/* Ears */}
      <circle cx="52" cy="40" r="11" fill="#182B23" className="panda-ear" />
      <circle cx="96" cy="40" r="11" fill="#182B23" className="panda-ear" />
      {/* Chubby body */}
      <ellipse cx="74" cy="96" rx="28" ry="26" fill="#FFFFFF" stroke="#182B23" strokeWidth="2.5" />
      {/* Black shoulder band */}
      <path d="M48 84 Q74 96 100 84 Q102 98 95 104 Q74 110 53 104 Q46 98 48 84 Z" fill="#182B23" />
      {/* Cute feet */}
      <g className="panda-foot-l">
        <ellipse cx="58" cy="120" rx="11" ry="7" fill="#182B23" />
        <ellipse cx="58" cy="120" rx="5" ry="3" fill="#DDF0C8" opacity="0.45" />
      </g>
      <g className="panda-foot-r">
        <ellipse cx="90" cy="120" rx="11" ry="7" fill="#182B23" />
        <ellipse cx="90" cy="120" rx="5" ry="3" fill="#DDF0C8" opacity="0.45" />
      </g>
      {/* Waving right arm */}
      <g className="panda-wave">
        <path d="M96 86 Q116 74 118 58" fill="none" stroke="#182B23" strokeWidth="13" strokeLinecap="round" />
        <circle cx="118" cy="57" r="7.5" fill="#182B23" />
        <circle cx="118" cy="57" r="3" fill="#F2A65A" opacity="0.7" />
      </g>
      {/* Round head */}
      <ellipse cx="74" cy="58" rx="28" ry="24" fill="#FFFFFF" stroke="#182B23" strokeWidth="2.5" />
      {/* Eye patches */}
      <ellipse cx="62" cy="57" rx="8.5" ry="10" transform="rotate(-14 62 57)" fill="#182B23" />
      <ellipse cx="86" cy="57" rx="8.5" ry="10" transform="rotate(14 86 57)" fill="#182B23" />
      {/* Blinking eyes */}
      <g className="panda-eye">
        <circle cx="63" cy="56" r="3.4" fill="#FFFFFF" />
        <circle cx="64" cy="55.5" r="1.4" fill="#182B23" />
        <circle cx="85" cy="56" r="3.4" fill="#FFFFFF" />
        <circle cx="84" cy="55.5" r="1.4" fill="#182B23" />
      </g>
      {/* Rosy cheeks */}
      <ellipse cx="53" cy="65" rx="4.5" ry="2.6" fill="#F2A65A" opacity="0.85" />
      <ellipse cx="95" cy="65" rx="4.5" ry="2.6" fill="#F2A65A" opacity="0.85" />
      {/* Nose & happy smile */}
      <ellipse cx="74" cy="64" rx="4.2" ry="2.8" fill="#182B23" />
      <path d="M68 69 Q74 75 80 69" fill="none" stroke="#182B23" strokeWidth="2.2" strokeLinecap="round" />
      {/* Left arm holding up the discount sign */}
      <g className="panda-sign">
        <path d="M52 88 Q36 78 30 62" fill="none" stroke="#182B23" strokeWidth="12" strokeLinecap="round" />
        <rect x="26" y="34" width="4" height="32" rx="2" fill="#DDF0C8" />
        <g transform="translate(2, 6) rotate(-7 30 22)">
          <rect x="0" y="0" width="60" height="30" rx="9" fill="#C8E67A" stroke="#173F35" strokeWidth="2.2" />
          <text
            className="panda-sign-text"
            x="30"
            y="19.5"
            textAnchor="middle"
            fill="#173F35"
            style={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: "10.5px" }}
          >
            {signLabel}
          </text>
        </g>
        <circle cx="30" cy="61" r="6.5" fill="#182B23" />
      </g>
    </svg>
  );
}
