import type { SportKey } from '../types/telemetry';

export interface SportMeta {
  key: SportKey;
  label: string;
  color: string;
  softBg: string;
}

export const SPORT_META: Record<SportKey, SportMeta> = {
  run: {
    key: 'run',
    label: '跑步',
    color: 'hsl(12, 56%, 54%)',
    softBg: 'hsla(12, 56%, 54%, 0.16)',
  },
  swim: {
    key: 'swim',
    label: '游水',
    color: 'hsl(192, 74%, 48%)',
    softBg: 'hsla(192, 74%, 48%, 0.16)',
  },
  trail_run: {
    key: 'trail_run',
    label: '越野跑',
    color: 'hsl(34, 78%, 50%)',
    softBg: 'hsla(34, 78%, 50%, 0.16)',
  },
  bike: {
    key: 'bike',
    label: '單車',
    color: 'hsl(152, 62%, 44%)',
    softBg: 'hsla(152, 62%, 44%, 0.16)',
  },
  other: {
    key: 'other',
    label: '其他',
    color: 'hsl(258, 48%, 62%)',
    softBg: 'hsla(258, 48%, 62%, 0.16)',
  },
};

export function getSportMeta(sport: string): SportMeta {
  if (sport === 'run' || sport === 'swim' || sport === 'trail_run' || sport === 'bike') {
    return SPORT_META[sport];
  }
  return SPORT_META.other;
}

export function formatKmCompact(km: number, decimals = 1): string {
  if (!km || km <= 0) return '0';
  if (decimals === 1 && km >= 10 && Math.abs(km - Math.round(km)) < 0.05) {
    return String(Math.round(km));
  }
  const fixed = km.toFixed(decimals);
  return fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed;
}
