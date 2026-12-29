"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * The single approved Motion use in the foundation: page content wrapper.
 * Renders visible by default (no hidden-until-hydrated state) and is
 * disabled entirely under prefers-reduced-motion.
 * Do not add scroll-triggered/excessive animation without a design requirement.
 */
export function Reveal({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <>{children}</>;
  return (
    <motion.div
      // Start at the animated end state: content (including all images)
      // must be visible server-side and never depend on hydration timing
      // to paint. Production homepage previously rendered blank when the
      // screenshot/first paint beat the opacity animation.
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
