import { createContext, useContext, useEffect, useRef, useState } from 'react';

export const InViewContext = createContext<boolean>(true);

export function useInViewContext(): boolean {
  return useContext(InViewContext);
}

function shouldSkipScrollReveal(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof IntersectionObserver === 'undefined') return true;
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
}

export interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
}

/**
 * Triggers once when the target element enters the viewport ("on show").
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options: UseInViewOptions = {},
) {
  const { threshold = 0.12, rootMargin = '0px 0px -36px 0px' } = options;
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState<boolean>(() => shouldSkipScrollReveal());

  useEffect(() => {
    if (inView) return undefined;
    const node = ref.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, threshold, rootMargin]);

  return { ref, inView };
}
