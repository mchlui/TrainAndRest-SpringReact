import type { HrvSummaryDto } from '../types/telemetry';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface HrvBaselineBoxProps {
  hrv: HrvSummaryDto | null | undefined;
}

export function HrvBaselineBox({ hrv }: HrvBaselineBoxProps) {
  const hasBaseline = Boolean(hrv && hrv.balanced_low);
  const lowUpper = hrv?.low_upper ?? Math.max(30, (hrv?.balanced_low ?? 50) - 4);
  const balLow = Math.max(lowUpper, hrv?.balanced_low ?? 50);
  const balUpper = Math.max(balLow + 4, hrv?.balanced_upper ?? balLow + 20);
  const minScale = Math.min(40, lowUpper - 14);
  const maxScale = Math.max(95, balUpper + 15);
  const span = Math.max(1, maxScale - minScale);

  const pctOf = (v: number) => Math.min(100, Math.max(0, ((v - minScale) / span) * 100));
  const targetMarkerPct = hasBaseline && hrv ? Math.min(96, Math.max(4, pctOf(hrv.last_night_avg))) : 0;
  const animatedMarkerPct = useAnimatedNumber(targetMarkerPct, { duration: 1100, delay: 120 });
  const animatedLastNight = useAnimatedNumber(hrv?.last_night_avg ?? 0, { duration: 1000 });

  if (!hasBaseline || !hrv) {
    return (
      <div className="kpi-embed-box" id="hrv-detail-card">
        <div className="kpi-embed-title">HRV 平衡狀態同個人基準區間</div>
        <div className="kpi-embed-empty">填入 Garmin Key 後顯示個人平衡帶</div>
      </div>
    );
  }

  const pLow = pctOf(lowUpper);
  const pBalLow = pctOf(balLow);
  const pBalUpper = pctOf(balUpper);

  const wLow = pLow;
  const wUnbal = pBalLow - pLow;
  const wBal = pBalUpper - pBalLow;
  const wHigh = 100 - pBalUpper;

  return (
    <div className="kpi-embed-box" id="hrv-detail-card">
      <div
        className="kpi-embed-head"
        style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}
      >
        <span className="kpi-embed-title">HRV 平衡狀態同個人基準區間</span>
        <span className="kpi-embed-meta tabular">
          5分峰 {hrv.five_min_high ?? '—'} ms · {hrv.readings_count} 讀數
        </span>
      </div>

      <div className="range-track range-track-compact" style={{ position: 'relative', height: 10 }}>
        <div style={{ width: `${wLow.toFixed(2)}%`, background: 'var(--status-bad)', opacity: 0.65 }} />
        <div style={{ width: `${wUnbal.toFixed(2)}%`, background: 'var(--status-warn)', opacity: 0.85 }} />
        <div style={{ width: `${wBal.toFixed(2)}%`, background: 'var(--status-good)', opacity: 0.85 }} />
        <div style={{ width: `${wHigh.toFixed(2)}%`, background: 'var(--accent-blue)', opacity: 0.65 }} />
      </div>

      <div
        className="range-pointer-row"
        style={{ position: 'relative', width: '100%', height: 12, marginTop: -2 }}
      >
        <span
          className="range-pointer-arrow"
          style={{
            position: 'absolute',
            top: 0,
            left: `${animatedMarkerPct.toFixed(2)}%`,
            transform: 'translateX(-50%)',
            fontSize: '0.68rem',
            lineHeight: 1,
            color: 'var(--text-primary)',
          }}
        >
          ▲
        </span>
      </div>

      <div
        className="kpi-embed-foot tabular"
        style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}
      >
        <span>
          昨晚 <strong>{Math.round(animatedLastNight)} ms</strong>
        </span>
        <span>
          平衡區 {hrv.balanced_low}–{hrv.balanced_upper} ms
        </span>
      </div>
    </div>
  );
}
