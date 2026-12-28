import { useState } from 'react';
import type { BodyBatteryPointDto, DashboardResponse, TimelineRowDto } from '../types/telemetry';
import { AnimatedNumber } from './AnimatedNumber';
import { HrvBaselineBox } from './HrvBaselineBox';
import { RevealOnShow } from './RevealOnShow';
import { SleepStagesBox } from './SleepStagesBox';
import { RecoveryPanel } from './RecoveryPanel';

interface DailyStatusSectionProps {
  data: DashboardResponse | null;
}

type DailyChartMode = 'all' | 'hrv' | 'sleep' | 'bb';

function MiniSparkline({
  values,
  color,
  bandLow,
  bandHigh,
}: {
  values: Array<number | null>;
  color: string;
  bandLow?: number | null;
  bandHigh?: number | null;
}) {
  const valid = values
    .map((v, i) => ({ v, i }))
    .filter((p): p is { v: number; i: number } => p.v !== null && Number.isFinite(p.v));
  if (valid.length < 2) {
    return <div className="sparkline-empty">等待 7 日數據</div>;
  }

  const W = 180;
  const H = 38;
  const padX = 6;
  const padY = 6;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  const allY = valid.map((p) => p.v);
  if (bandLow !== null && bandLow !== undefined) allY.push(bandLow);
  if (bandHigh !== null && bandHigh !== undefined) allY.push(bandHigh);

  const rawMin = Math.min(...allY);
  const rawMax = Math.max(...allY);
  const span = Math.max(4, rawMax - rawMin);
  const minY = rawMin - span * 0.12;
  const maxY = rawMax + span * 0.12;

  const denomX = Math.max(1, values.length - 1);
  const xOf = (idx: number) => padX + (plotW * idx) / denomX;
  const yOf = (val: number) => padY + plotH * (1 - (val - minY) / (maxY - minY));

  const pts = valid.map((p) => `${xOf(p.i).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ');
  const last = valid[valid.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sparkline-svg" aria-hidden="true">
      {bandLow !== null && bandLow !== undefined && bandHigh !== null && bandHigh !== undefined && (
        <rect
          x={padX}
          y={yOf(bandHigh)}
          width={plotW}
          height={Math.max(2, yOf(bandLow) - yOf(bandHigh))}
          fill={color}
          opacity="0.14"
          rx="2"
        />
      )}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1000}
        className="chart-line-draw chart-line-spark"
        points={pts}
      />
      <circle
        cx={xOf(last.i)}
        cy={yOf(last.v)}
        r="3.5"
        fill={color}
        stroke="var(--bg-surface)"
        strokeWidth="1.5"
        className="chart-dot-pop"
        style={{ animationDelay: '720ms' }}
      />
    </svg>
  );
}

function IntradayBatteryMiniChart({
  points,
  latest,
  peak,
}: {
  points: BodyBatteryPointDto[];
  latest: number | null;
  peak: number | null;
}) {
  if (points.length >= 2) {
    const W = 180;
    const H = 38;
    const padX = 6;
    const padY = 5;
    const plotW = W - padX * 2;
    const plotH = H - padY * 2;
    const xOf = (idx: number) => padX + (plotW * idx) / (points.length - 1);
    const yOf = (val: number) => padY + plotH * (1 - Math.max(0, Math.min(100, val)) / 100);
    const linePts = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ');
    const areaPts = `${xOf(0).toFixed(1)},${(padY + plotH).toFixed(1)} ${linePts} ${xOf(
      points.length - 1,
    ).toFixed(1)},${(padY + plotH).toFixed(1)}`;
    const lastIdx = points.length - 1;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="sparkline-svg" aria-hidden="true">
        <polygon
          points={areaPts}
          fill="var(--accent-brand)"
          opacity="0.18"
          className="chart-area-reveal"
        />
        <polyline
          fill="none"
          stroke="var(--accent-brand)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1000}
          className="chart-line-draw chart-line-spark"
          points={linePts}
        />
        <circle
          cx={xOf(lastIdx)}
          cy={yOf(points[lastIdx].v)}
          r="3.5"
          fill="var(--accent-brand)"
          stroke="var(--bg-surface)"
          strokeWidth="1.5"
          className="chart-dot-pop"
          style={{ animationDelay: '720ms' }}
        />
      </svg>
    );
  }

  if (latest !== null || peak !== null) {
    const curPct = Math.max(0, Math.min(100, latest ?? peak ?? 0));
    const peakPct = Math.max(curPct, Math.min(100, peak ?? curPct));
    return (
      <div className="bb-mini-bar-wrap" aria-hidden="true">
        <div className="bb-mini-bar-track">
          <div className="bb-mini-bar-peak" style={{ width: `${peakPct}%` }} />
          <div className="bb-mini-bar-fill" style={{ width: `${curPct}%` }} />
        </div>
      </div>
    );
  }

  return <div className="sparkline-empty">等待即日電量數據</div>;
}

function calcSevenDayDelta(rows: TimelineRowDto[], pick: (r: TimelineRowDto) => number | null): number | null {
  const vals = rows.map(pick).filter((v): v is number => v !== null && Number.isFinite(v));
  if (vals.length < 2) return null;
  return vals[vals.length - 1] - vals[0];
}

function calcAverage(rows: TimelineRowDto[], pick: (r: TimelineRowDto) => number | null): number | null {
  const vals = rows.map(pick).filter((v): v is number => v !== null && Number.isFinite(v));
  if (vals.length === 0) return null;
  return vals.reduce((acc, v) => acc + v, 0) / vals.length;
}

export function DailyStatusSection({ data }: DailyStatusSectionProps) {
  const [chartMode, setChartMode] = useState<DailyChartMode>('all');
  const [bbDay, setBbDay] = useState<'today' | 'yesterday'>('today');

  const rows = (data?.timeline || []).slice(-7);
  const latest = data?.vitals?.latest;
  const prev = data?.vitals?.previous;
  const hrvToday = data?.hrv?.today;
  const bbToday = data?.body_battery?.today;
  const bbSelected = data?.body_battery?.[bbDay] || null;
  const sleepToday = data?.sleep?.today;
  const sleepYest = data?.sleep?.yesterday;

  const rangeLabel =
    rows.length >= 2
      ? `${rows[0].short_date} – ${rows[rows.length - 1].short_date}`
      : rows.length === 1
        ? rows[0].short_date
        : '近 7 日';

  // HRV KPI values
  const hrvVal = hrvToday?.last_night_avg ?? latest?.hrv ?? null;
  const hrvStatus = hrvToday?.status || (hrvVal !== null ? 'SYNCED' : '—');
  const hrv7dAvg = hrvToday?.weekly_avg ?? calcAverage(rows, (r) => r.hrv);
  const hrv7dDelta = calcSevenDayDelta(rows, (r) => r.hrv);

  // Sleep KPI values
  const sleepScore = sleepToday?.score ?? latest?.sleep_score ?? null;
  const sleepDelta =
    sleepScore !== null && prev?.sleep_score !== null && prev?.sleep_score !== undefined
      ? Math.round(sleepScore - prev.sleep_score)
      : null;
  const sleepDur = sleepToday?.duration_hk || latest?.sleep_hk || '—';
  const sleep7dAvg = calcAverage(rows, (r) => r.sleep_score);

  // Body Battery KPI values (today only on card)
  const bbPeak = bbToday?.max ?? latest?.bb_max ?? null;
  const bbLatest = bbToday?.latest ?? latest?.bb_latest ?? null;
  const bbCharged = bbToday?.charged ?? latest?.bb_charged ?? null;
  const bbDrained = bbToday?.drained ?? latest?.bb_drained ?? null;
  const bbPointsToday = bbToday?.points || [];

  const renderBodyBatteryDetail = () => {
    const W = 760;
    const H = 220;
    const padL = 44;
    const padR = 28;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const dayLabel = bbDay === 'today' ? '今日' : '尋日';
    const accentColor = bbDay === 'today' ? 'var(--accent-brand)' : 'var(--accent-blue)';

    const header = (
      <div className="section-head" style={{ marginBottom: 10 }}>
        <div>
          <h2>Garmin Body Battery 詳細電量曲線</h2>
          <p>切換檢視今日最新充電／消耗曲線同尋日全日走勢</p>
        </div>
        <div className="segmented" role="group" aria-label="Body Battery 日期切換">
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
    );

    if (!bbSelected || !bbSelected.points || bbSelected.points.length < 2) {
      return (
        <>
          {header}
          <p className="callout-note">
            暫未載入{dayLabel} Garmin Body Battery 時間序列數據（需設定 Garmin Personal API Key）。
          </p>
        </>
      );
    }

    const pts = bbSelected.points;
    const xs = pts.map((_, i) => padL + (plotW * i) / (pts.length - 1));
    const yOf = (val: number) => padT + plotH * (1 - val / 100);
    const linePts = pts.map((p, i) => `${xs[i].toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ');
    const areaPts = `${xs[0].toFixed(1)},${(padT + plotH).toFixed(1)} ${linePts} ${xs[
      pts.length - 1
    ].toFixed(1)},${(padT + plotH).toFixed(1)}`;
    const labelStep = Math.max(1, Math.ceil(pts.length / 8));
    const evDesc = (bbSelected.events || [])
      .map(
        (e) =>
          `${e.type === 'SLEEP' ? '睡眠' : '運動'} ${(e.impact ?? 0) >= 0 ? '+' : ''}${e.impact ?? 0}`,
      )
      .join(' · ');

    return (
      <>
        {header}
        <div id="bb-chart" className="chart-box">
          <svg
            key={`bb-svg-${bbDay}-${bbSelected.date}-${pts.length}`}
            viewBox={`0 0 ${W} ${H}`}
            className="chart-svg"
            role="img"
            aria-label={`${dayLabel} Body Battery 曲線`}
          >
            <defs>
              <linearGradient id="bb-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>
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
            <polygon points={areaPts} fill="url(#bb-area-grad)" className="chart-area-reveal" />
            <polyline
              fill="none"
              stroke={accentColor}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1000}
              className="chart-line-draw"
              points={linePts}
            />
            {pts.map((p, i) => {
              const cx = xs[i];
              const cy = yOf(p.v);
              const showLbl =
                i === 0 || i === pts.length - 1 || p.v === bbSelected.max || i % labelStep === 0;
              const delayMs = Math.round((i / Math.max(1, pts.length - 1)) * 920);
              return (
                <g
                  key={i}
                  className="chart-dot-pop"
                  style={{ animationDelay: `${delayMs}ms` }}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r="4.5"
                    fill={accentColor}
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
          {dayLabel}（{bbSelected.date}）｜充電 +{bbSelected.charged ?? 0} · 消耗 -
          {bbSelected.drained ?? 0} · 峰值 {bbSelected.max ?? '—'} · 最新 {bbSelected.latest ?? '—'}
          {evDesc ? `（事件影響：${evDesc}）` : ''}
        </p>
      </>
    );
  };

  const renderSevenDayChart = () => {
    if (rows.length === 0) {
      return <p className="callout-note">載入數據後顯示近 7 日 HRV 同睡眠變化。</p>;
    }

    const W = 760;
    const H = 235;
    const padL = 44;
    const padR = 30;
    const padT = 26;
    const padB = 36;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const xs = rows.map((_, i) => padL + (plotW * (i + 0.5)) / rows.length);

    type SeriesSpec = {
      key: string;
      label: string;
      color: string;
      pick: (r: TimelineRowDto) => number | null;
      formatVal?: (v: number, r: TimelineRowDto) => string;
    };

    let series: SeriesSpec[];
    if (chartMode === 'hrv') {
      series = [
        {
          key: 'hrv',
          label: 'HRV 夜間均值 (ms)',
          color: 'var(--status-good)',
          pick: (r) => r.hrv,
          formatVal: (v) => `${Math.round(v)}`,
        },
      ];
    } else if (chartMode === 'sleep') {
      series = [
        {
          key: 'sleep_score',
          label: '昨晚睡眠分數 (分)',
          color: 'var(--accent-blue)',
          pick: (r) => r.sleep_score,
          formatVal: (v) => `${Math.round(v)}`,
        },
      ];
    } else {
      series = [
        {
          key: 'hrv',
          label: 'HRV 狀態 (ms)',
          color: 'var(--status-good)',
          pick: (r) => r.hrv,
          formatVal: (v) => `${Math.round(v)}`,
        },
        {
          key: 'sleep_score',
          label: '睡眠分數',
          color: 'var(--accent-blue)',
          pick: (r) => r.sleep_score,
          formatVal: (v) => `${Math.round(v)}`,
        },
      ];
    }

    const numericVals = series.flatMap((s) =>
      rows.map((r) => s.pick(r)).filter((v): v is number => v !== null && Number.isFinite(v)),
    );
    if (
      (chartMode === 'hrv' || chartMode === 'all') &&
      hrvToday?.balanced_low &&
      hrvToday?.balanced_upper
    ) {
      numericVals.push(hrvToday.balanced_low, hrvToday.balanced_upper);
    }

    if (numericVals.length === 0) {
      return (
        <p className="callout-note">
          此指標目前未有 7 日數據，請確認 Intervals.icu 或 Garmin Personal API Key 已連線。
        </p>
      );
    }

    let minY: number;
    let maxY: number;
    if (chartMode === 'sleep') {
      minY = Math.max(0, Math.floor((Math.min(...numericVals) - 10) / 10) * 10);
      maxY = 100;
    } else {
      minY = Math.max(0, Math.floor((Math.min(...numericVals) - 8) / 10) * 10);
      maxY = Math.min(110, Math.ceil((Math.max(...numericVals) + 10) / 10) * 10);
      if (maxY - minY < 20) {
        maxY = minY + 20;
      }
    }

    const stepY = (maxY - minY) / 4;
    const ticks = [0, 1, 2, 3, 4].map((k) => Math.round(minY + stepY * k));
    const yOf = (val: number) => padT + plotH * (1 - (val - minY) / (maxY - minY));

    return (
      <>
        <div id="daily-7d-chart" className="chart-box">
          <svg
            key={`daily-svg-${chartMode}-${rows.length}-${rows[rows.length - 1]?.date || ''}`}
            viewBox={`0 0 ${W} ${H}`}
            className="chart-svg"
            role="img"
            aria-label="日常狀態 7 天變化圖表"
          >
            <defs>
              {series.map((s) => (
                <linearGradient key={s.key} id={`daily-grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>
            {(chartMode === 'hrv' || chartMode === 'all') &&
              hrvToday?.balanced_low &&
              hrvToday?.balanced_upper && (
                <g>
                  <rect
                    x={padL}
                    y={yOf(hrvToday.balanced_upper)}
                    width={plotW}
                    height={Math.max(2, yOf(hrvToday.balanced_low) - yOf(hrvToday.balanced_upper))}
                    fill="var(--status-good)"
                    opacity="0.11"
                  />
                  <text
                    x={W - padR - 4}
                    y={yOf(hrvToday.balanced_upper) + 13}
                    textAnchor="end"
                    fill="var(--status-good)"
                    fontSize="11"
                    fontWeight="600"
                  >
                    HRV 平衡區 {hrvToday.balanced_low}–{hrvToday.balanced_upper} ms
                  </text>
                </g>
              )}

            {ticks.map((t, idx) => {
              const y = yOf(t);
              return (
                <g key={`${t}-${idx}`}>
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

            {rows.map((r, i) => (
              <g key={r.date}>
                <text
                  x={xs[i]}
                  y={H - (chartMode === 'sleep' ? 16 : 10)}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="12"
                  className="tabular"
                >
                  {r.short_date}
                </text>
                {chartMode === 'sleep' && r.sleep_hk && r.sleep_hk !== '—' && (
                  <text
                    x={xs[i]}
                    y={H - 3}
                    textAnchor="middle"
                    fill="var(--text-secondary)"
                    fontSize="10"
                  >
                    {r.sleep_hk}
                  </text>
                )}
              </g>
            ))}

            {series.map((s, sIdx) => {
              const valid = rows
                .map((r, i) => ({ val: s.pick(r), x: xs[i], row: r }))
                .filter(
                  (p): p is { val: number; x: number; row: TimelineRowDto } =>
                    p.val !== null && Number.isFinite(p.val),
                );
              if (valid.length === 0) return null;
              const pts = valid.map((p) => `${p.x.toFixed(1)},${yOf(p.val).toFixed(1)}`).join(' ');
              const areaPts =
                valid.length >= 2
                  ? `${valid[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${pts} ${valid[
                      valid.length - 1
                    ].x.toFixed(1)},${(padT + plotH).toFixed(1)}`
                  : '';
              const labelOffset = series.length > 1 && sIdx === 0 ? 16 : -10;
              return (
                <g key={s.key}>
                  {series.length === 1 && areaPts && (
                    <polygon
                      points={areaPts}
                      fill={`url(#daily-grad-${s.key})`}
                      className="chart-area-reveal"
                    />
                  )}
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={1000}
                    className="chart-line-draw"
                    style={{ animationDelay: `${sIdx * 160}ms` }}
                    points={pts}
                  />
                  {valid.map((p, idx) => (
                    <g
                      key={idx}
                      className="chart-dot-pop"
                      style={{ animationDelay: `${sIdx * 160 + 140 + idx * 115}ms` }}
                    >
                      <circle
                        cx={p.x}
                        cy={yOf(p.val)}
                        r="4.5"
                        fill={s.color}
                        stroke="var(--bg-surface)"
                        strokeWidth="2"
                      />
                      <text
                        x={p.x}
                        y={yOf(p.val) + labelOffset}
                        textAnchor="middle"
                        fill={series.length === 1 ? 'var(--text-primary)' : s.color}
                        fontSize="11.5"
                        fontWeight="700"
                        className="tabular"
                      >
                        {s.formatVal ? s.formatVal(p.val, p.row) : p.val}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="legend-row">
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

  return (
    <section className="dashboard-section" id="section-daily" aria-label="日常狀態（7 天變化）">
      <div className="dashboard-section-head">
        <div>
          <div className="section-title-row">
            <span className="section-eyebrow section-eyebrow-daily">SECTION A</span>
            <h2>日常狀態（7 天變化）</h2>
          </div>
          <p className="section-desc">
            HRV 狀態・昨晚睡眠近 7 日走勢（{rangeLabel}）＋ 即日 Body Battery（點擊指標卡切換下方詳情圖表）
          </p>
        </div>
        <div className="segmented" role="group" aria-label="日常狀態圖表切換">
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'all'}
            onClick={() => setChartMode('all')}
          >
            綜合 7 天
          </button>
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'hrv'}
            onClick={() => setChartMode('hrv')}
          >
            HRV
          </button>
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'sleep'}
            onClick={() => setChartMode('sleep')}
          >
            睡眠
          </button>
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'bb'}
            onClick={() => setChartMode('bb')}
          >
            Body Battery
          </button>
        </div>
      </div>

      <RevealOnShow>
        <div className="kpi-grid-3">
        <article
          className={`card kpi-card kpi-card-interactive ${chartMode === 'hrv' ? 'is-focused' : ''}`}
          onClick={() => setChartMode(chartMode === 'hrv' ? 'all' : 'hrv')}
        >
          <div className="kpi-header">
            <span>HRV 狀態（Garmin）</span>
            <span
              className={`kpi-delta tabular ${
                hrvStatus === 'BALANCED'
                  ? 'text-good'
                  : hrvStatus === 'UNBALANCED'
                    ? 'text-warn'
                    : hrvStatus === 'LOW' || hrvStatus === 'POOR'
                      ? 'text-bad'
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
                <AnimatedNumber value={Math.round(hrvVal)} duration={1050} />{' '}
                <span className="kpi-unit">ms</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <MiniSparkline
            values={rows.map((r) => r.hrv)}
            color="var(--status-good)"
            bandLow={hrvToday?.balanced_low}
            bandHigh={hrvToday?.balanced_upper}
          />
          <HrvBaselineBox hrv={hrvToday} />
          <div className="kpi-sub tabular" id="kpi-hrv-sub">
            {hrvToday?.balanced_low
              ? `7日均 ${hrv7dAvg !== null ? Math.round(hrv7dAvg) : '—'} · 平衡區 ${hrvToday.balanced_low}–${hrvToday.balanced_upper} ms`
              : `7日均 ${hrv7dAvg !== null ? Math.round(hrv7dAvg) : '—'} ms`}
            {hrv7dDelta !== null
              ? ` · 7日 ${hrv7dDelta >= 0 ? '+' : ''}${Math.round(hrv7dDelta)}`
              : ''}
          </div>
        </article>

        <article
          className={`card kpi-card kpi-card-interactive ${chartMode === 'sleep' ? 'is-focused' : ''}`}
          onClick={() => setChartMode(chartMode === 'sleep' ? 'all' : 'sleep')}
        >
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
                <AnimatedNumber value={Math.round(sleepScore)} duration={1050} delay={80} />{' '}
                <span className="kpi-unit">分 · {sleepDur}</span>
              </>
            ) : (
              sleepDur
            )}
          </div>
          <MiniSparkline values={rows.map((r) => r.sleep_score)} color="var(--accent-blue)" />
          <SleepStagesBox today={sleepToday} yesterday={sleepYest} />
          <div className="kpi-sub tabular" id="kpi-sleep-sub">
            {sleepToday?.deep_pct !== undefined
              ? `深睡 ${sleepToday.deep_pct}% · REM ${sleepToday.rem_pct}%`
              : `睡眠時長 ${sleepDur}`}
            {sleep7dAvg !== null ? ` · 7日均 ${Math.round(sleep7dAvg)} 分` : ''}
          </div>
        </article>

        <article
          className={`card kpi-card kpi-card-interactive ${chartMode === 'bb' ? 'is-focused' : ''}`}
          onClick={() => setChartMode(chartMode === 'bb' ? 'all' : 'bb')}
        >
          <div className="kpi-header">
            <span>Body Battery（即日）</span>
            <span className="kpi-delta text-good tabular" id="kpi-bb-charged">
              {bbCharged !== null ? `充電 +${bbCharged}` : bbPeak !== null ? '今日' : '—'}
            </span>
          </div>
          <div className="kpi-value tabular" id="kpi-bb">
            {bbPeak !== null ? (
              <>
                <AnimatedNumber value={bbPeak} duration={1000} delay={140} />{' '}
                <span className="kpi-unit">
                  →{' '}
                  {bbLatest !== null ? (
                    <AnimatedNumber value={bbLatest} duration={1150} delay={180} />
                  ) : (
                    '—'
                  )}
                </span>
              </>
            ) : (
              '—'
            )}
          </div>
          <IntradayBatteryMiniChart points={bbPointsToday} latest={bbLatest} peak={bbPeak} />
          <div className="kpi-sub tabular" id="kpi-bb-sub">
            {bbPeak !== null
              ? `今日峰值 ${bbPeak} · 尚餘 ${bbLatest ?? '—'}${
                  bbDrained !== null ? ` · 消耗 -${bbDrained}` : ''
                }`
              : '需設定 Garmin Personal API Key'}
          </div>
        </article>
      </div>
      </RevealOnShow>

      <RevealOnShow>
        <article className="card section-chart-card">
          {chartMode === 'bb' ? renderBodyBatteryDetail() : renderSevenDayChart()}
        </article>
      </RevealOnShow>

      {chartMode === 'all' && <RecoveryPanel data={data} embedded />}
    </section>
  );
}
