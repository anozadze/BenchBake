import { useEffect, useRef, useState } from 'react';

/**
 * useCountUp — stepped count-up for big score numbers (pixel-art juice,
 * 2026-11-29). The value advances in 8 discrete steps (Minecraft sprites
 * move in frames, not tweens) over ~0.5s; snaps straight to `target` under
 * prefers-reduced-motion. Pure UI — never touches game state.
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
      const stepped = Math.ceil(t * 8) / 8; // 8 discrete frames
      const v = Math.round(from + (target - from) * stepped);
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
