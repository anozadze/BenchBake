import { useEffect, useRef, useState } from 'react';

/**
 * useCountUp — smooth count-up for big score numbers (M12 Warm Bakery: was a
 * stepped pixel count-up at 2026-11-29). The value eases to `target` over
 * ~0.5s; snaps straight to `target` under prefers-reduced-motion. Pure UI —
 * never touches game state.
 */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);
  const reducedRef = useRef(false);

  useEffect(() => {
    reducedRef.current =
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (reducedRef.current) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const from = fromRef.current;
    if (from === target) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const duration = 500;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) * (1 - t); // gentle ease-out (M12 smooth juice)
      const v = Math.round(from + (target - from) * eased);
      setValue(v);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
        setValue(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return value;
}
