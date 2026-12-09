import type { DashboardResponse } from '../types/telemetry';

interface KpiGridProps {
  data: DashboardResponse | null;
}

export function KpiGrid({ data }: KpiGridProps) {
  const latest = data?.vitals?.latest;
  const prev = data?.vitals?.previous;
  const hrvToday = data?.hrv?.today;
  const bbToday = data?.body_battery?.today;
  const sleepToday = data?.sleep?.today;

  const tsb = latest?.tsb;
  const tsbDiff =
    tsb !== undefined && prev?.tsb !== undefined ? tsb - prev.tsb : null;

  const hrvVal = hrvToday?.last_night_avg ?? latest?.hrv ?? null;
  const hrvStatus = hrvToday?.status || (hrvVal ? 'SYNCED' : '—');

  const sleepScore = sleepToday?.score ?? latest?.sleep_score ?? null;
  const sleepDelta =
    sleepScore !== null && prev?.sleep_score !== null && prev?.sleep_score !== undefined
      ? Math.round(sleepScore - prev.sleep_score)
      : null;
  const sleepDur = sleepToday?.duration_hk || latest?.sleep_hk || '—';

  return (
    <section className="kpi-grid" aria-label="關鍵指標">
      <article className="card kpi-card">
        <div className="kpi-header">
          <span>體能狀態 Form (TSB)</span>
          <span
            className={`kpi-delta tabular ${
              tsbDiff !== null ? (tsbDiff >= 0 ? 'text-good' : 'text-warn') : ''
            }`}
            id="kpi-tsb-delta"
          >
            {tsbDiff !== null ? `${tsbDiff >= 0 ? '+' : ''}${tsbDiff.toFixed(1)} 較尋日` : '—'}
          </span>
        </div>
        <div className="kpi-value tabular" id="kpi-tsb">
          {tsb !== undefined ? tsb.toFixed(1) : '—'}
        </div>
        <div className="kpi-sub tabular" id="kpi-tsb-sub">
          CTL {latest?.ctl ?? '—'} · ATL {latest?.atl ?? '—'} · 負荷比 {latest?.acwr ?? '—'}
        </div>
      </article>

      <article className="card kpi-card">
        <div className="kpi-header">
          <span>HRV 狀態（Garmin）</span>
          <span
            className={`kpi-delta tabular ${
              hrvStatus === 'BALANCED'
                ? 'text-good'
                : hrvStatus === 'UNBALANCED'
                  ? 'text-warn'
                  : ''
            }`}
            id="kpi-hrv-status"
          >
            {hrvStatus}
          </span>
        </div>
        <div className="kpi-value tabular" id="kpi-hrv">
          {hrvVal !== null ? (
            <>
              {hrvVal} <span className="kpi-unit">ms</span>
            </>
          ) : (
            '—'
          )}
        </div>
        <div className="kpi-sub tabular" id="kpi-hrv-sub">
          {hrvToday?.balanced_low
            ? `7日均 ${hrvToday.weekly_avg ?? '—'} · 平衡區 ${hrvToday.balanced_low}–${hrvToday.balanced_upper} ms`
            : '同步自 Intervals.icu Wellness'}
        </div>
      </article>

      <article className="card kpi-card">
        <div className="kpi-header">
          <span>Body Battery 電量</span>
          <span className="kpi-delta text-good tabular" id="kpi-bb-charged">
            {bbToday?.charged ? `充電 +${bbToday.charged}` : bbToday?.max ? '今日' : '—'}
          </span>
        </div>
        <div className="kpi-value tabular" id="kpi-bb">
          {bbToday?.max !== null && bbToday?.max !== undefined ? (
            <>
              {bbToday.max} <span className="kpi-unit">→ {bbToday.latest ?? '—'}</span>
            </>
          ) : latest?.bb_max ? (
            `${latest.bb_max} → ${latest.bb_latest ?? '—'}`
          ) : (
            '—'
          )}
        </div>
        <div className="kpi-sub tabular" id="kpi-bb-sub">
          {bbToday?.max !== null && bbToday?.max !== undefined
            ? `峰值 ${bbToday.max} · 最新尚餘 ${bbToday.latest ?? '—'}`
            : '需設定 Garmin Personal API Key'}
        </div>
      </article>

      <article className="card kpi-card">
        <div className="kpi-header">
          <span>昨晚睡眠</span>
          <span
            className={`kpi-delta tabular ${
              sleepDelta !== null ? (sleepDelta >= 0 ? 'text-good' : 'text-warn') : ''
            }`}
            id="kpi-sleep-delta"
          >
            {sleepDelta !== null ? `${sleepDelta >= 0 ? '+' : ''}${sleepDelta} 分` : '—'}
          </span>
        </div>
        <div className="kpi-value tabular" id="kpi-sleep">
          {sleepScore !== null ? (
            <>
              {Math.round(sleepScore)} <span className="kpi-unit">分</span>
            </>
          ) : (
            '—'
          )}
        </div>
        <div className="kpi-sub tabular" id="kpi-sleep-sub">
          {sleepDur}
          {sleepToday?.deep_pct !== undefined
            ? ` · 深睡 ${sleepToday.deep_pct}% · REM ${sleepToday.rem_pct}%`
            : ''}
        </div>
      </article>
    </section>
  );
}
