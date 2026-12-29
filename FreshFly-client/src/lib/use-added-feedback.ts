"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Brief "added to cart" confirmation state for Add to Cart buttons:
 * `flash()` shows the added state (check icon + label swap, animated via
 * `.animate-cart-added`) and it resets automatically after `duration` ms.
 */
export function useAddedFeedback(duration = 1600) {
  const [added, setAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  const flash = useCallback(() => {
    setAdded(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAdded(false), duration);
  }, [duration]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  return { added, flash };
}
