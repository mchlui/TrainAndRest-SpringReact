import type { Vo2MaxRankDto } from '../types/telemetry';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface Vo2MaxGaugeCardProps {
  vo2Max: number | null | undefined;
  rank: Vo2MaxRankDto | null | undefined;
}

const SEGMENTS = [
  { key: 'POOR', color: '#ef4444', startPct: 0, endPct: 20 },
  { key: 'FAIR', color: '#f59e0b', startPct: 20, endPct: 40 },
  { key: 'GOOD', color: '#22c55e', startPct: 40, endPct: 60 },
  { key: 'EXCELLENT', color: '#38bdf8', startPct: 60, endPct: 80 },
  { key: 'SUPERIOR', color: '#a855f7', startPct: 80, endPct: 100 },
] as const;

const LEVEL_COLOR: Record<string, string> = {
  POOR: '#ef4444',
  FAIR: '#f59e0b',
  GOOD: '#22c55e',
  EXCELLENT: '#38bdf8',
  SUPERIOR: '#a855f7',
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function getNextTargetNote(rank: Vo2MaxRankDto): string {
  const v = rank.value;
  if (rank.level === 'SUPERIOR') {
    return '已達最頂級「優越」水平';
  }
  if (rank.level === 'EXCELLENT') {
    return `距離「優越」差 ${(rank.superior_min - v).toFixed(1)}`;
  }
  if (rank.level === 'GOOD') {
    return `距離「優秀」差 ${(rank.excellent_min - v).toFixed(1)}`;
  }
  if (rank.level === 'FAIR') {
    return `距離「良好」差 ${(rank.good_min - v).toFixed(1)}`;
  }
  return `距離「一般」差 ${(rank.fair_min - v).toFixed(1)}`;
}

export function Vo2MaxGaugeCard({ vo2Max, rank }: Vo2MaxGaugeCardProps) {
  const targetPct = rank ? Math.max(2, Math.min(98, rank.gauge_pct)) : 50;
  const animatedVo2 = useAnimatedNumber(vo2Max ?? 0, { duration: 1150 });
  const animatedPct = useAnimatedNumber(vo2Max != null ? targetPct : 0, { duration: 1250 });

  if (vo2Max === null || vo2Max === undefined) {
    return (
      <div className="verdict-metric-pill" id="vo2-gauge-pill">
        <span className="verdict-metric-label">VO2 Max（最大攝氧量）</span>
        <strong className="verdict-metric-val tabular">—</strong>
        <span className="verdict-metric-note">有氧心肺能力指標</span>
      </div>
    );
  }

  // 220-degree Garmin-style gauge from 160 deg (bottom-left) clockwise to 380 deg (bottom-right)
  const cx = 56;
  const cy = 54;
  const r = 41;
  const startAngle = 160;
  const totalSweep = 220;
  const segSpan = totalSweep / 5;
  const gapDeg = 3.5;

  const clampedPct = Math.max(0, Math.min(100, animatedPct));
  const pointerAngle = startAngle + (clampedPct / 100) * totalSweep;
  const pointerPos = polarToCartesian(cx, cy, r, pointerAngle);
  const accent = (rank && LEVEL_COLOR[rank.level]) || 'var(--status-good)';
  const genderZh = rank?.gender === 'F' ? '女性' : rank?.gender === 'M' ? '男性' : '';
  const demoLabel = rank?.age_group ? `${rank.age_group}${genderZh}標準` : 'Garmin / Cooper 標準';

  return (
    <div className="vo2-gauge-pill gauge-luminous" id="vo2-gauge-pill">
      <svg
        width="104"
        height="76"
        viewBox="0 0 112 82"
        className="vo2-gauge-svg"
        role="img"
        aria-label={`VO2 Max ${vo2Max}，${rank?.level_zh || ''}，${rank?.percentile_label || ''}`}
      >
        <defs>
          <filter
            id="vo2-glow"
            filterUnits="userSpaceOnUse"
            x="-12"
            y="-12"
            width="136"
            height="106"
          >
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {SEGMENTS.map((seg, idx) => {
          const s = startAngle + idx * segSpan + gapDeg / 2;
          const e = startAngle + (idx + 1) * segSpan - gapDeg / 2;
          const isCurrent = rank?.level === seg.key;
          const isReached = clampedPct >= seg.startPct;
          const isActiveNow = clampedPct >= seg.startPct && clampedPct <= seg.endPct + 2;
          return (
            <path
              key={seg.key}
              d={describeArc(cx, cy, r, s, e)}
              fill="none"
              stroke={seg.color}
              strokeWidth={isCurrent && isReached ? '8.5' : isActiveNow ? '7.5' : '6.5'}
              strokeLinecap="round"
              opacity={isCurrent && isReached ? 1 : isReached ? 0.62 : 0.28}
              filter={isCurrent && isReached ? 'url(#vo2-glow)' : undefined}
            />
          );
        })}

        {/* Luminous halo + pointer sweeping from 0% to target */}
        <circle
          cx={pointerPos.x}
          cy={pointerPos.y}
          r="9"
          fill={accent}
          opacity="0.22"
        />
        <circle
          cx={pointerPos.x}
          cy={pointerPos.y}
          r="5"
          fill="#ffffff"
          stroke={accent}
          strokeWidth="2.5"
          filter="url(#vo2-glow)"
        />

        <text
          x={cx}
          y={cy - 1}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="20"
          fontWeight="700"
          className="tabular"
        >
          {animatedVo2.toFixed(1)}
        </text>
        <text
          x={cx}
          y={cy + 15}
          textAnchor="middle"
          fill={accent}
          fontSize="11.5"
          fontWeight="700"
        >
          {rank?.level_zh || 'VO2 Max'}
        </text>
      </svg>

      <div className="vo2-gauge-copy">
        <div className="verdict-metric-label">VO2 Max（最大攝氧量）</div>
        <div className="vo2-rank-main" style={{ color: accent }}>
          {rank ? `${rank.level_zh} · ${rank.percentile_label}` : '有氧心肺能力指標'}
        </div>
        {rank && (
          <div className="verdict-metric-note tabular">
            {demoLabel} · {getNextTargetNote(rank)}
          </div>
        )}
      </div>
    </div>
  );
}
