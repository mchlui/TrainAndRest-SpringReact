import { useState } from 'react';
import type { DashboardResponse } from '../types/telemetry';

interface RecoveryPanelProps {
  data: DashboardResponse | null;
  embedded?: boolean;
}

export function RecoveryPanel({ data, embedded = false }: RecoveryPanelProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const timeline = data?.timeline || [];

  const tableCard = (
    <article className="card" id="timeline-table-card">
      <div className="section-head">
        <div>
          <h2>近 7 日雙源恢復指標總表</h2>
          <p>整合 Intervals.icu 同 Garmin Connect Personal API 只讀數據（壓力、SpO2、靜息心率、步數）</p>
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
  );

  if (embedded) {
    return (
      <div id="panel-recovery" className="recovery-embedded" aria-label="恢復同壓力深度總表">
        <div className="embedded-subhead">
          <div>
            <h3>恢復同壓力深度總表（近 7 日）</h3>
            <p>每日負荷、HRV、睡眠、Body Battery、壓力同血氧對照表</p>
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
