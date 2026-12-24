import { useState } from 'react';
import type { DashboardResponse } from '../types/telemetry';

interface RecoveryPanelProps {
  data: DashboardResponse | null;
  embedded?: boolean;
}

export function RecoveryPanel({ data, embedded = false }: RecoveryPanelProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const timeline = [...(data?.timeline || [])].reverse();
  const v = data?.vitals;
  const latest = v?.latest;
  const todayDate = latest?.date;

  const tableCard = (
    <article className="card" id="timeline-table-card">
      <div className="section-head">
        <div>
          <h2>近 7 日雙源恢復指標總表</h2>
          <p>整合 Intervals.icu 同 Garmin Connect Personal API 只讀數據（睡眠血氧／靜息心率、全天候壓力、全日 SpO2、步數）</p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table tabular">
          <thead>
            <tr>
              <th>日期</th>
              <th>CTL / ATL / TSB</th>
              <th>HRV</th>
              <th>睡眠（分數）</th>
              <th>睡眠血氧 / 靜息心率</th>
              <th>全天候壓力</th>
              <th>全日 SpO2</th>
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
                <td>
                  {r.sleep_hk} {r.sleep_score ? `(${Math.round(r.sleep_score)}分)` : ''}
                </td>
                <td>
                  <div>
                    {r.spo2_sleep ? `${r.spo2_sleep}%` : '—'} · {r.rhr ? `${r.rhr} bpm` : '—'}
                  </div>
                  {r.date === todayDate && v?.rhr_7d_avg !== null && v?.rhr_7d_avg !== undefined && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      RHR 7日均 {v.rhr_7d_avg} bpm
                    </div>
                  )}
                </td>
                <td>
                  {r.stress ?? '—'}
                  {r.date === todayDate && v?.stress_rest_pct !== null && v?.stress_rest_pct !== undefined
                    ? ` (休${v.stress_rest_pct}%)`
                    : ''}
                </td>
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
  );

  if (embedded) {
    return (
      <div id="panel-recovery" className="recovery-embedded" aria-label="恢復同壓力深度總表">
        <div className="embedded-subhead">
          <div>
            <h3>恢復同壓力深度總表（近 7 日）</h3>
            <p>每日負荷、HRV、睡眠、睡眠血氧／靜息心率、全天候壓力同全日血氧對照表</p>
          </div>
          <button
            type="button"
            className="btn btn-compact"
            id="btn-toggle-recovery-detail"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? '收起總表' : '展開總表'}
          </button>
        </div>
        {expanded && <div className="recovery-embedded-cards">{tableCard}</div>}
      </div>
    );
  }

  return (
    <section id="panel-recovery" className="tab-panel" role="tabpanel">
      {tableCard}
    </section>
  );
}
