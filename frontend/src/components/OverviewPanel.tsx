import type { DashboardResponse } from '../types/telemetry';

interface OverviewPanelProps {
  data: DashboardResponse | null;
}

export function OverviewPanel({ data }: OverviewPanelProps) {
  const v = data?.vitals;

  return (
    <section id="panel-overview" className="tab-panel" role="tabpanel">
      <article className="card">
        <div className="section-head">
          <div>
            <h2>Garmin 全天候壓力總覽</h2>
            <p>今日同尋日壓力均值及休息比例（體能年齡、VO2 Max 已移至頁首；睡眠血氧／靜息心率已併入近 7 日總表）</p>
          </div>
        </div>
        <div className="stat-tile" id="overview-vitals-strip">
          <div className="stat-label">全天候壓力 Stress</div>
          <div className="stat-main tabular text-good">{v?.stress_today ?? '—'}</div>
          <div className="stat-note">
            尋日 {v?.stress_yesterday ?? '—'} · 休息佔 {v?.stress_rest_pct ?? '—'}%
          </div>
        </div>
      </article>
    </section>
  );
}
