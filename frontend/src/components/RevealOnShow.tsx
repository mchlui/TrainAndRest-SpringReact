import type { ReactNode } from 'react';
import { InViewContext, useInView } from '../hooks/useInView';

interface RevealOnShowProps {
  children: ReactNode;
  className?: string;
  threshold?: number;
  rootMargin?: string;
}

export function RevealOnShow({
  children,
  className = '',
  threshold = 0.12,
  rootMargin = '0px 0px -36px 0px',
}: RevealOnShowProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold, rootMargin });

  return (
    <InViewContext.Provider value={inView}>
      <div
        ref={ref}
        className={`reveal-block ${inView ? 'reveal-shown' : 'reveal-pending'} ${className}`.trim()}
      >
        {children}
      </div>
    </InViewContext.Provider>
  );
}
