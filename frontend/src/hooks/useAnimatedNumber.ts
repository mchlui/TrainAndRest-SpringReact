import { useEffect, useRef, useState } from 'react';
import { useInViewContext } from './useInView';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface AnimatedNumberOptions {
  duration?: number;
  delay?: number;
  startFromZero?: boolean;
  enabled?: boolean;
}

/**
 * Smoothly animates a numeric value using requestAnimationFrame (easeOutQuart).
 * Automatically waits until its enclosing <RevealOnShow> enters the viewport before starting.
 */
export function useAnimatedNumber(
  target: number | null | undefined,
  options: AnimatedNumberOptions = {},
): number {
  const { duration = 950, delay = 0, startFromZero = true, enabled } = options;
  const inView = useInViewContext();
  const isActive = enabled !== undefined ? enabled : inView;
  const numericTarget = target != null && Number.isFinite(target) ? target : 0;

  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion() || (!startFromZero && isActive) ? numericTarget : 0,
  );
  const currentRef = useRef<number>(
    prefersReducedMotion() || (!startFromZero && isActive) ? numericTarget : 0,
  );

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    if (prefersReducedMotion()) {
      currentRef.current = numericTarget;
      const id = window.requestAnimationFrame(() => setDisplayValue(numericTarget));
      return () => window.cancelAnimationFrame(id);
    }

    const from = startFromZero && currentRef.current === numericTarget ? 0 : currentRef.current;
    const delta = numericTarget - from;
    if (Math.abs(delta) < 1e-6) {
      return undefined;
    }

    let rafId = 0;
    let timeoutId: number | undefined;
    let startTime = 0;

    const tick = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / Math.max(120, duration));
      const eased = 1 - Math.pow(1 - progress, 4);
      const next = from + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = numericTarget;
        setDisplayValue(numericTarget);
      }
    };

    if (delay > 0) {
      timeoutId = window.setTimeout(() => {
        rafId = window.requestAnimationFrame(tick);
      }, delay);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [numericTarget, duration, delay, startFromZero, isActive]);

  return displayValue;
}
