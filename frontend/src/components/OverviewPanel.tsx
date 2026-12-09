import { useState } from 'react';
import type { DashboardResponse } from '../types/telemetry';

interface OverviewPanelProps {
  data: DashboardResponse | null;
  anon: boolean;
}

export function OverviewPanel({ data, anon }: OverviewPanelProps) {
  const [bbDay, setBbDay] = useState<'today' | 'yesterday'>('today');
  const [trendMode, setTrendMode] = useState<'load' | 'recovery'>('load');

  const bbObj = data?.body_battery?.[bbDay] || null;
  const rows = data?.timeline || [];
  const v = data?.vitals;
  const latest = v?.latest;
  const hrvToday = data?.hrv?.today;

  // Body Battery Chart geometry
  const W = 680;
  const H = 215;
  const padL = 42;
  const padR = 28;
  const padT = 26;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const renderBodyBatteryChart = () => {
    if (!bbObj || !bbObj.points || bbObj.points.length < 2) {
      return (
        <>
          <p className="callout-note">暫未載入 Garmin Body Battery 時間序列數據。</p>
          <p className="callout-note" id="bb-caption">
            撳右上角「API Key 設定」填入你嘅 Garmin Personal API Key（或於 Spring Boot 環境變數配置）即可經 REST API 顯示完整電量曲線。
          </p>
        </>
      );
    }

    const pts = bbObj.points;
    const xs = pts.map((_, i) => padL + (plotW * i) / (pts.length - 1));
    const yOf = (val: number) => padT + plotH * (1 - val / 100);
    const linePts = pts.map((p, i) => `${xs[i].toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ');
    const areaPts = `${xs[0].toFixed(1)},${(padT + plotH).toFixed(1)} ${linePts} ${xs[
      pts.length - 1
    ].toFixed(1)},${(padT + plotH).toFixed(1)}`;
    const labelStep = Math.max(1, Math.ceil(pts.length / 8));
    const evDesc = (bbObj.events || [])
      .map((e) => `${e.type === 'SLEEP' ? '睡眠' : '運動'} ${(e.impact ?? 0) >= 0 ? '+' : ''}${e.impact ?? 0}`)
      .join(' · ');

    return (
      <>
        <div id="bb-chart" className="chart-box">
          <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label="Body Battery 曲線">
            {[0, 25, 50, 75, 100].map((t) => {
              const y = yOf(t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="12"
                    className="tabular"
                  >
                    {t}
                  </text>
                </g>
              );
            })}
            <polygon points={areaPts} fill="var(--accent-brand)" opacity="0.15" />
            <polyline
              fill="none"
              stroke="var(--accent-brand)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePts}
            />
            {pts.map((p, i) => {
              const cx = xs[i];
              const cy = yOf(p.v);
              const showLbl =
                i === 0 || i === pts.length - 1 || p.v === bbObj.max || i % labelStep === 0;
              return (
                <g key={i}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r="4.5"
                    fill="var(--accent-brand)"
                    stroke="var(--bg-surface)"
                    strokeWidth="2"
                  />
                  {showLbl && (
                    <>
                      <text
                        x={cx}
                        y={cy - 9}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        fontSize="12"
                        fontWeight="700"
                        className="tabular"
                      >
                        {p.v}
                      </text>
                      <text
                        x={cx}
                        y={H - 10}
                        textAnchor="middle"
                        fill="var(--text-muted)"
                        fontSize="12"
                        className="tabular"
                      >
                        {p.t}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
        <p className="callout-note" id="bb-caption">
          {bbObj.date}｜充電 +{bbObj.charged ?? 0} · 消耗 -{bbObj.drained ?? 0} · 峰值 {bbObj.max} · 最新{' '}
          {bbObj.latest}
          {evDesc ? `（事件影響：${evDesc}）` : ''}
        </p>
      </>
    );
  };

  const renderTrendChart = () => {
    if (rows.length === 0) {
      return <p className="callout-note">載入數據後顯示近三日體能同恢復走勢。</p>;
    }

    const tH = 230;
    const tPadL = 44;
    const tPadR = 34;
    const tPadT = 24;
    const tPadB = 34;
    const tPlotW = W - tPadL - tPadR;
    const tPlotH = tH - tPadT - tPadB;
    const xs = rows.map((_, i) => tPadL + (tPlotW * (i + 0.5)) / rows.length);

    let minY: number;
    let maxY: number;
    let ticks: number[];
    let series: Array<{ key: 'atl' | 'ctl' | 'tsb' | 'sleep_score' | 'hrv' | 'rhr'; label: string; color: string }>;

    if (trendMode === 'load') {
      const vals = rows.flatMap((r) => [r.ctl, r.atl, r.tsb]);
      minY = Math.min(-20, Math.floor(((vals.length ? Math.min(...vals) : 0) - 5) / 10) * 10);
      maxY = Math.max(65, Math.ceil(((vals.length ? Math.max(...vals) : 50) + 8) / 10) * 10);
      ticks = Array.from(new Set([minY, 0, Math.round(maxY * 0.33), Math.round(maxY * 0.66), maxY]));
      series = [
        { key: 'atl', label: '短期疲勞 ATL', color: 'var(--status-warn)' },
        { key: 'ctl', label: '長期體能 CTL', color: 'var(--accent-blue)' },
        { key: 'tsb', label: '狀態 Form (TSB)', color: 'var(--status-good)' },
      ];
    } else {
      minY = 30;
      maxY = 95;
      ticks = [35, 50, 65, 80, 95];
      series = [
        { key: 'sleep_score', label: '睡眠分數', color: 'var(--accent-blue)' },
        { key: 'hrv', label: 'HRV (ms)', color: 'var(--status-good)' },
        { key: 'rhr', label: '靜息心率 (bpm)', color: 'var(--chart-rhr)' },
      ];
    }

    const yOf = (val: number) => tPadT + tPlotH * (1 - (val - minY) / (maxY - minY));

    return (
      <>
        <div id="trend-chart" className="chart-box">
          <svg viewBox={`0 0 ${W} ${tH}`} className="chart-svg" role="img" aria-label="近三日走勢圖">
            {trendMode === 'recovery' && hrvToday?.balanced_low && hrvToday?.balanced_upper && (
              <g>
                <rect
                  x={tPadL}
                  y={yOf(hrvToday.balanced_upper)}
                  width={tPlotW}
                  height={Math.max(2, yOf(hrvToday.balanced_low) - yOf(hrvToday.balanced_upper))}
                  fill="var(--status-good)"
                  opacity="0.12"
                />
                <text
                  x={W - tPadR - 6}
                  y={yOf(hrvToday.balanced_upper) + 14}
                  textAnchor="end"
                  fill="var(--status-good)"
                  fontSize="12"
                  fontWeight="600"
                >
                  HRV 平衡帶 {hrvToday.balanced_low}–{hrvToday.balanced_upper}
                </text>
              </g>
            )}

            {ticks.map((t) => {
              const y = yOf(t);
              return (
                <g key={t}>
                  <line
                    x1={tPadL}
                    y1={y}
                    x2={W - tPadR}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                    strokeDasharray={t === 0 ? '4 3' : undefined}
                  />
                  <text
                    x={tPadL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="12"
                    className="tabular"
                  >
                    {t}
                  </text>
                </g>
              );
            })}

            {rows.map((r, i) => (
              <text
                key={r.date}
                x={xs[i]}
                y={tH - 10}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="12"
                className="tabular"
              >
                {r.short_date}
              </text>
            ))}

            {series.map((s) => {
              const valid = rows
                .map((r, i) => ({ val: r[s.key], x: xs[i] }))
                .filter((p): p is { val: number; x: number } => p.val !== null && p.val !== undefined);
              if (valid.length === 0) return null;
              const pts = valid.map((p) => `${p.x.toFixed(1)},${yOf(p.val).toFixed(1)}`).join(' ');
              return (
                <g key={s.key}>
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pts}
                  />
                  {valid.map((p, idx) => (
                    <g key={idx}>
                      <circle
                        cx={p.x}
                        cy={yOf(p.val)}
                        r="5"
                        fill={s.color}
                        stroke="var(--bg-surface)"
                        strokeWidth="2"
                      />
                      <text
                        x={p.x}
                        y={yOf(p.val) - 10}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        fontSize="12"
                        fontWeight="700"
                        className="tabular"
                      >
                        {Math.round(p.val * 10) / 10}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>

        <div id="trend-legend" className="legend-row">
          {series.map((s) => (
            <span key={s.key} className="legend-item">
              <span className="swatch" style={{ background: s.color }} />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      </>
    );
  };

  const ageLine =
    !anon && v?.chronological_age && v?.fitness_age
      ? `比實際 ${v.chronological_age} 歲年輕 ${(v.chronological_age - v.fitness_age).toFixed(1)} 歲`
      : 'Garmin 體能評估';

  return (
    <section id="panel-overview" className="tab-panel" role="tabpanel">
      <article className="card">
        <div className="section-head">
          <div>
            <h2>Garmin Body Battery 身體電量曲線</h2>
            <p>切換檢視今日最新充電／消耗曲線同尋日全日走勢</p>
          </div>
          <div className="segmented">
            <button
              type="button"
              className="seg-btn"
              id="seg-bb-today"
              data-active={bbDay === 'today'}
              onClick={() => setBbDay('today')}
            >
              今日
            </button>
            <button
              type="button"
              className="seg-btn"
              id="seg-bb-yest"
              data-active={bbDay === 'yesterday'}
              onClick={() => setBbDay('yesterday')}
            >
              尋日
            </button>
          </div>
        </div>
        {renderBodyBatteryChart()}
      </article>

      <article className="card">
        <div className="section-head">
          <div>
            <h2>近三日負荷同恢復走勢</h2>
            <p>結合 Intervals.icu 負荷模型（CTL / ATL / TSB）同 Garmin HRV 平衡帶</p>
          </div>
          <div className="segmented">
            <button
              type="button"
              className="seg-btn"
              id="seg-trend-load"
              data-active={trendMode === 'load'}
              onClick={() => setTrendMode('load')}
            >
              體能 / 疲勞 / Form
            </button>
            <button
              type="button"
              className="seg-btn"
              id="seg-trend-rec"
              data-active={trendMode === 'recovery'}
              onClick={() => setTrendMode('recovery')}
            >
              HRV / 睡眠分數 / RHR
            </button>
          </div>
        </div>
        {renderTrendChart()}
      </article>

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
    </section>
  );
}
