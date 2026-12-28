import type { SleepSummaryDto } from '../types/telemetry';

interface SleepStagesBoxProps {
  today: SleepSummaryDto | null | undefined;
  yesterday: SleepSummaryDto | null | undefined;
}

function SleepNightRow({ label, sleep }: { label: string; sleep: SleepSummaryDto }) {
  return (
    <div className="sleep-mini-night">
      <div className="sleep-mini-row-head tabular">
        <strong>
          {label} {sleep.score ?? '—'}分 · {sleep.duration_hk}
        </strong>
        <span>
          {sleep.start_hm || '—'}–{sleep.end_hm || '—'} · 醒{sleep.awake_count}次
        </span>
      </div>
      <div className="stacked-bar stacked-bar-compact bar-reveal-x">
        <div
          className="stacked-seg"
          style={{ width: `${sleep.deep_pct}%`, background: 'var(--chart-deep)' }}
          title={`深睡 ${sleep.deep_hk} (${sleep.deep_pct}%)`}
        >
          {sleep.deep_pct >= 18 ? `${Math.round(sleep.deep_pct)}%` : ''}
        </div>
        <div
          className="stacked-seg"
          style={{ width: `${sleep.light_pct}%`, background: 'var(--chart-light)' }}
          title={`淺睡 ${sleep.light_hk} (${sleep.light_pct}%)`}
        >
          {sleep.light_pct >= 18 ? `${Math.round(sleep.light_pct)}%` : ''}
        </div>
        <div
          className="stacked-seg"
          style={{ width: `${sleep.rem_pct}%`, background: 'var(--chart-rem)' }}
          title={`REM ${sleep.rem_hk} (${sleep.rem_pct}%)`}
        >
          {sleep.rem_pct >= 18 ? `${Math.round(sleep.rem_pct)}%` : ''}
        </div>
        {sleep.awake_pct >= 2 && (
          <div
            className="stacked-seg"
            style={{ width: `${sleep.awake_pct}%`, background: 'var(--status-warn)' }}
            title={`清醒 ${sleep.awake_hk} (${sleep.awake_pct}%)`}
          />
        )}
      </div>
      <div className="sleep-mini-legend tabular">
        <span>
          <i className="mini-dot" style={{ background: 'var(--chart-deep)' }} />深 {sleep.deep_hk}
        </span>
        <span>
          <i className="mini-dot" style={{ background: 'var(--chart-light)' }} />淺 {sleep.light_hk}
        </span>
        <span>
          <i className="mini-dot" style={{ background: 'var(--chart-rem)' }} />REM {sleep.rem_hk}
        </span>
      </div>
    </div>
  );
}

export function SleepStagesBox({ today, yesterday }: SleepStagesBoxProps) {
  if (!today) {
    return (
      <div className="kpi-embed-box" id="sleep-detail-card">
        <div className="kpi-embed-title">睡眠階段對比（深層 / 淺層 / REM）</div>
        <div className="kpi-embed-empty">填入 Garmin Key 後顯示深／淺／REM 階段比例</div>
      </div>
    );
  }

  return (
    <div className="kpi-embed-box" id="sleep-detail-card">
      <div className="kpi-embed-head">
        <span className="kpi-embed-title">睡眠階段對比（深層 / 淺層 / REM）</span>
        {today.recommended_need_hk ? (
          <span className="tone-badge tone-good badge-xs">今晚建議 {today.recommended_need_hk}</span>
        ) : (
          <span className="kpi-embed-meta tabular">
            心率 {today.avg_hr ?? '—'} · 壓力 {today.avg_stress ?? '—'}
          </span>
        )}
      </div>
      <SleepNightRow label="昨晚" sleep={today} />
      {yesterday ? <SleepNightRow label="前晚" sleep={yesterday} /> : null}
    </div>
  );
}
