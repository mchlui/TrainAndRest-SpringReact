import type { DashboardResponse } from '../types/telemetry';

interface OverviewPanelProps {
  data: DashboardResponse | null;
  anon: boolean;
}

export function OverviewPanel({ data, anon }: OverviewPanelProps) {
  const v = data?.vitals;
  const latest = v?.latest;

  const ageLine =
    !anon && v?.chronological_age && v?.fitness_age
      ? `比實際 ${v.chronological_age} 歲年輕 ${(v.chronological_age - v.fitness_age).toFixed(1)} 歲`
      : 'Garmin 體能評估';

  return (
    <section id="panel-overview" className="tab-panel" role="tabpanel">
      <article className="card">
        <div className="section-head">
          <div>
            <h2>Garmin 健康同心肺指標總覽</h2>
            <p>全天候壓力、體能年齡、VO2 Max 及睡眠血氧／靜息心率（Body Battery 詳細曲線已移至上方 SECTION A）</p>
          </div>
        </div>
        <div className="mini-grid-4" id="overview-vitals-strip">
          <div className="stat-tile">
            <div className="stat-label">全天候壓力 Stress</div>
            <div className="stat-main tabular text-good">{v?.stress_today ?? '—'}</div>
            <div className="stat-note">
              尋日 {v?.stress_yesterday ?? '—'} · 休息佔 {v?.stress_rest_pct ?? '—'}%
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">體能年齡（Garmin）</div>
            <div className="stat-main tabular">{v?.fitness_age ? `${v.fitness_age} 歲` : '—'}</div>
            <div className="stat-note">{ageLine}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">VO2 Max（最大攝氧量）</div>
            <div className="stat-main tabular">{v?.vo2_max ?? '—'}</div>
            <div className="stat-note">有氧心肺能力指標</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">睡眠血氧 / 靜息心率</div>
            <div className="stat-main tabular">
              {v?.spo2_sleep_avg ? `${v.spo2_sleep_avg}%` : '—'} · {latest?.rhr ?? '—'} bpm
            </div>
            <div className="stat-note">RHR 7日均 {v?.rhr_7d_avg ?? '—'} bpm</div>
          </div>
        </div>
      </article>
    </section>
  );
}
