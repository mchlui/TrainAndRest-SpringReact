import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface AnimatedNumberProps {
  value: number | null | undefined;
  decimals?: number;
  duration?: number;
  delay?: number;
  prefix?: string;
  suffix?: string;
  showPlus?: boolean;
  locale?: boolean;
  stripTrailingZero?: boolean;
  fallback?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  duration = 950,
  delay = 0,
  prefix = '',
  suffix = '',
  showPlus = false,
  locale = false,
  stripTrailingZero = false,
  fallback = '—',
  className,
}: AnimatedNumberProps) {
  const animated = useAnimatedNumber(value, { duration, delay });

  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={className}>{fallback}</span>;
  }

  // Avoid flashing "-0" or "-0.0" during negative-number transitions near 0
  const safeVal = Math.abs(animated) < Math.pow(10, -(decimals + 1)) ? 0 : animated;
  const sign = showPlus && safeVal > 0 ? '+' : '';

  let formatted: string;
  if (locale) {
    formatted = safeVal.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  } else {
    formatted = decimals > 0 ? safeVal.toFixed(decimals) : String(Math.round(safeVal));
  }

  if (stripTrailingZero && decimals > 0 && formatted.endsWith('.0')) {
    formatted = formatted.slice(0, -2);
  }

  return (
    <span className={className}>
      {prefix}
      {sign}
      {formatted}
      {suffix}
    </span>
  );
}
