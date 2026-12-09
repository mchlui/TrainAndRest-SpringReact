import type { DashboardResponse, SleepSummaryDto } from '../types/telemetry';

interface RecoveryPanelProps {
  data: DashboardResponse | null;
}

export function RecoveryPanel({ data }: RecoveryPanelProps) {
  const hrvT = data?.hrv?.today;
  const sT = data?.sleep?.today;
  const sY = data?.sleep?.yesterday;
  const timeline = data?.timeline || [];

  const renderSleepBar = (label: string, s: SleepSummaryDto) => (
    <div style={{ marginTop: 14 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          fontSize: '0.82rem',
          marginBottom: 6,
          gap: 8,
        }}
      >
        <strong>
          {label}｜{s.score ?? '—'} 分 · {s.duration_hk}（{s.start_hm || '—'}–{s.end_hm || '—'}）·
          夜醒 {s.awake_count} 次
        </strong>
        <span style={{ color: 'var(--text-secondary)' }}>
          深睡 {s.deep_pct}% · REM {s.rem_pct}%
        </span>
      </div>
      <div className="stacked-bar">
        <div
          className="stacked-seg"
          style={{ width: `${s.deep_pct}%`, background: 'var(--chart-deep)' }}
        >
          深 {s.deep_hk}
        </div>
        <div
          className="stacked-seg"
          style={{ width: `${s.light_pct}%`, background: 'var(--chart-light)' }}
        >
          淺 {s.light_hk}
        </div>
        <div
          className="stacked-seg"
          style={{ width: `${s.rem_pct}%`, background: 'var(--chart-rem)' }}
        >
          REM {s.rem_hk}
        </div>
        {s.awake_pct >= 2 && (
          <div
            className="stacked-seg"
            style={{ width: `${s.awake_pct}%`, background: 'var(--status-warn)' }}
          >
            醒 {s.awake_hk}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section id="panel-recovery" className="tab-panel" role="tabpanel">
      <article className="card" id="hrv-detail-card">
        {hrvT && hrvT.balanced_low ? (
          (() => {
            const minScale = Math.min(40, (hrvT.low_upper || 56) - 14);
            const maxScale = Math.max(95, (hrvT.balanced_upper || 80) + 15);
            const span = maxScale - minScale;
            const wLow = Math.max(5, (((hrvT.low_upper || 56) - minScale) / span) * 100);
            const wUnbal = Math.max(3, ((hrvT.balanced_low - (hrvT.low_upper || 56)) / span) * 100);
            const wBal = Math.max(
              10,
              (((hrvT.balanced_upper || 80) - hrvT.balanced_low) / span) * 100,
            );
            const wHigh = Math.max(5, 100 - wLow - wUnbal - wBal);
            const markerPct = Math.min(
              96,
              Math.max(4, ((hrvT.last_night_avg - minScale) / span) * 100),
            );

            return (
              <>
                <div className="section-head">
                  <div>
                    <h2>Garmin HRV 平衡狀態同個人基準區間</h2>
                    <p>
                      昨晚共 {hrvT.readings_count} 個 5 分鐘讀數 · 5 分鐘最高峰值{' '}
                      {hrvT.five_min_high ?? '—'} ms
                    </p>
                  </div>
                  <span
                    className={`tone-badge ${
                      hrvT.status === 'BALANCED' ? 'tone-good' : 'tone-warn'
                    }`}
                  >
                    {hrvT.status}
                  </span>
                </div>
                <div className="range-track">
                  <div style={{ width: `${wLow}%`, background: 'var(--status-bad)', opacity: 0.65 }} />
                  <div
                    style={{ width: `${wUnbal}%`, background: 'var(--status-warn)', opacity: 0.85 }}
                  />
                  <div
                    style={{ width: `${wBal}%`, background: 'var(--status-good)', opacity: 0.85 }}
                  />
                  <div
                    style={{ width: `${wHigh}%`, background: 'var(--accent-blue)', opacity: 0.65 }}
                  />
                </div>
                <div className="range-marker-wrap tabular">
                  <div className="range-marker" style={{ left: `${markerPct.toFixed(1)}%` }}>
                    <strong>▲ 昨晚 {hrvT.last_night_avg} ms</strong>
                    <br />
                    <span style={{ color: 'var(--text-muted)' }}>
                      7日均 {hrvT.weekly_avg ?? '—'} ms · 平衡區 {hrvT.balanced_low}–
                      {hrvT.balanced_upper} ms
                    </span>
                  </div>
                </div>
              </>
            );
          })()
        ) : (
          <>
            <h2>HRV 恢復紀錄</h2>
            <p className="callout-note">
              填入 Garmin Personal API Key 後即可顯示個人基準平衡帶（單日 HRV 數值已列於下方總表）。
            </p>
          </>
        )}
      </article>

      <article className="card" id="sleep-detail-card">
        {sT ? (
          <>
            <div className="section-head">
              <div>
                <h2>睡眠階段對比（深層 / 淺層 / REM）</h2>
                <p>
                  睡眠平均心率 {sT.avg_hr ?? '—'} bpm · 睡眠壓力 {sT.avg_stress ?? '—'} · 呼吸{' '}
                  {sT.avg_respiration ?? '—'} 次/分
                </p>
              </div>
              {sT.recommended_need_hk && (
                <span className="tone-badge tone-good">今晚建議睡足 {sT.recommended_need_hk}</span>
              )}
            </div>
            {renderSleepBar(`昨晚 (${sT.date})`, sT)}
            {sY ? renderSleepBar(`前晚 (${sY.date})`, sY) : null}
          </>
        ) : (
          <>
            <h2>睡眠紀錄</h2>
            <p className="callout-note">
              填入 Garmin Personal API Key 後即可顯示深／淺／REM 睡眠階段比例（總睡眠時長同分數已列於下方總表）。
            </p>
          </>
        )}
      </article>

      <article className="card" id="timeline-table-card">
        <div className="section-head">
          <div>
            <h2>雙源恢復指標總表</h2>
            <p>整合 Intervals.icu 同 Garmin Connect Personal API 只讀數據</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table tabular">
            <thead>
              <tr>
                <th>日期</th>
                <th>CTL / ATL / TSB</th>
                <th>HRV</th>
                <th>靜息心率</th>
                <th>睡眠（分數）</th>
                <th>Body Battery</th>
                <th>壓力</th>
                <th>SpO2</th>
                <th>步數 / 樓層</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((r) => (
                <tr key={r.date}>
                  <td>
                    <strong>{r.date}</strong>
                  </td>
                  <td>
                    {r.ctl} / {r.atl} /{' '}
                    <strong className={r.tsb >= -10 ? 'text-good' : 'text-warn'}>{r.tsb}</strong>
                  </td>
                  <td>{r.hrv ? `${r.hrv} ms` : '—'}</td>
                  <td>{r.rhr ? `${r.rhr} bpm` : '—'}</td>
                  <td>
                    {r.sleep_hk} {r.sleep_score ? `(${Math.round(r.sleep_score)}分)` : ''}
                  </td>
                  <td>{r.bb_max ? `${r.bb_max} → ${r.bb_latest ?? '—'}` : '—'}</td>
                  <td>{r.stress ?? '—'}</td>
                  <td>{r.spo2_avg ? `${r.spo2_avg}%` : '—'}</td>
                  <td>
                    {r.steps ? r.steps.toLocaleString() : '—'} / {r.floors ?? '—'}層
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
