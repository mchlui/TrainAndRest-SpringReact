import { useState } from 'react';
import type { DashboardResponse, TimelineRowDto } from '../types/telemetry';
import { AnimatedNumber } from './AnimatedNumber';
import { RevealOnShow } from './RevealOnShow';

interface TrainingStatusSectionProps {
  data: DashboardResponse | null;
}

type TrainingChartMode = 'form_fitness' | 'full';

function getFormZone(tsb: number): { label: string; toneClass: string } {
  if (tsb > 5) return { label: '新鮮恢復區', toneClass: 'tone-good' };
  if (tsb >= -10) return { label: '平衡維持區', toneClass: 'tone-good' };
  if (tsb >= -20) return { label: '最佳訓練區', toneClass: 'tone-warn' };
  return { label: '高疲勞警示', toneClass: 'tone-bad' };
}

function TrainingMiniSparkline({
  values,
  color,
  showZeroLine,
}: {
  values: number[];
  color: string;
  showZeroLine?: boolean;
}) {
  if (values.length < 2) {
    return <div className="sparkline-empty">等待 7 日數據</div>;
  }

  const W = 220;
  const H = 42;
  const padX = 6;
  const padY = 6;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  const allY = showZeroLine ? [...values, 0] : values;
  const rawMin = Math.min(...allY);
  const rawMax = Math.max(...allY);
  const span = Math.max(4, rawMax - rawMin);
  const minY = rawMin - span * 0.14;
  const maxY = rawMax + span * 0.14;

  const xOf = (idx: number) => padX + (plotW * idx) / Math.max(1, values.length - 1);
  const yOf = (val: number) => padY + plotH * (1 - (val - minY) / (maxY - minY));
  const pts = values.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const lastIdx = values.length - 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sparkline-svg" aria-hidden="true">
      {showZeroLine && (
        <line
          x1={padX}
          y1={yOf(0)}
          x2={W - padX}
          y2={yOf(0)}
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      )}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1000}
        className="chart-line-draw chart-line-spark"
        points={pts}
      />
      <circle
        cx={xOf(lastIdx)}
        cy={yOf(values[lastIdx])}
        r="3.8"
        fill={color}
        stroke="var(--bg-surface)"
        strokeWidth="1.6"
        className="chart-dot-pop"
        style={{ animationDelay: '720ms' }}
      />
    </svg>
  );
}

export function TrainingStatusSection({ data }: TrainingStatusSectionProps) {
  const [chartMode, setChartMode] = useState<TrainingChartMode>('form_fitness');

  const rows = (data?.timeline || []).slice(-7);
  const latest = data?.vitals?.latest;
  const prev = data?.vitals?.previous;
  const oldest = rows.length >= 2 ? rows[0] : null;

  const rangeLabel =
    rows.length >= 2
      ? `${rows[0].short_date} – ${rows[rows.length - 1].short_date}`
      : rows.length === 1
        ? rows[0].short_date
        : '近 7 日';

  const tsb = latest?.tsb;
  const tsbPrevDiff =
    tsb !== undefined && prev?.tsb !== undefined ? tsb - prev.tsb : null;
  const tsb7dDiff =
    tsb !== undefined && oldest !== null ? tsb - oldest.tsb : null;
  const formZone = tsb !== undefined ? getFormZone(tsb) : null;

  const ctl = latest?.ctl;
  const ctlPrevDiff =
    ctl !== undefined && prev?.ctl !== undefined ? ctl - prev.ctl : null;
  const ctl7dDiff =
    ctl !== undefined && oldest !== null ? ctl - oldest.ctl : null;

  const renderChart = () => {
    if (rows.length === 0) {
      return <p className="callout-note">載入數據後顯示近 7 日 Form (TSB) 同 Fitness (CTL) 走勢。</p>;
    }

    const W = 760;
    const H = 245;
    const padL = 46;
    const padR = 30;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const xs = rows.map((_, i) => padL + (plotW * (i + 0.5)) / rows.length);

    const series: Array<{
      key: 'ctl' | 'tsb' | 'atl';
      label: string;
      color: string;
      pick: (r: TimelineRowDto) => number;
    }> =
      chartMode === 'form_fitness'
        ? [
            { key: 'ctl', label: '長期體能 Fitness (CTL)', color: 'var(--accent-blue)', pick: (r) => r.ctl },
            { key: 'tsb', label: '體能狀態 Form (TSB)', color: 'var(--status-good)', pick: (r) => r.tsb },
          ]
        : [
            { key: 'ctl', label: '長期體能 Fitness (CTL)', color: 'var(--accent-blue)', pick: (r) => r.ctl },
            { key: 'atl', label: '短期疲勞 Fatigue (ATL)', color: 'var(--status-warn)', pick: (r) => r.atl },
            { key: 'tsb', label: '體能狀態 Form (TSB)', color: 'var(--status-good)', pick: (r) => r.tsb },
          ];

    const vals = series.flatMap((s) => rows.map((r) => s.pick(r)));
    vals.push(0);
    const minY = Math.min(-20, Math.floor((Math.min(...vals) - 6) / 10) * 10);
    const maxY = Math.max(50, Math.ceil((Math.max(...vals) + 8) / 10) * 10);
    const ticks = Array.from(
      new Set([
        minY,
        0,
        Math.round(maxY * 0.35),
        Math.round(maxY * 0.7),
        maxY,
      ]),
    ).sort((a, b) => a - b);

    const yOf = (val: number) => padT + plotH * (1 - (val - minY) / (maxY - minY));
    const zeroY = yOf(0);
    const slotW = plotW / rows.length;
    const barW = Math.min(26, slotW * 0.32);

    return (
      <>
        <div id="training-7d-chart" className="chart-box">
          <svg
            key={`training-svg-${chartMode}-${rows.length}-${rows[rows.length - 1]?.date || ''}`}
            viewBox={`0 0 ${W} ${H}`}
            className="chart-svg"
            role="img"
            aria-label="訓練狀態 7 天變化圖表"
          >
            <defs>
              <linearGradient id="ctl-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-blue)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="var(--accent-blue)" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {ticks.map((t) => {
              const y = yOf(t);
              const isZero = t === 0;
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke={isZero ? 'var(--border-strong)' : 'var(--border-subtle)'}
                    strokeWidth={isZero ? '1.3' : '1'}
                    strokeDasharray={isZero ? '5 4' : undefined}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={isZero ? 'var(--text-secondary)' : 'var(--text-muted)'}
                    fontSize="12"
                    fontWeight={isZero ? '700' : '400'}
                    className="tabular"
                  >
                    {t}
                  </text>
                </g>
              );
            })}

            {/* Subtle TSB bars from 0 baseline so Form positive/negative pops immediately */}
            {rows.map((r, i) => {
              const valY = yOf(r.tsb);
              const rectY = Math.min(zeroY, valY);
              const rectH = Math.max(2, Math.abs(valY - zeroY));
              const fill =
                r.tsb >= -10
                  ? 'var(--status-good)'
                  : r.tsb >= -20
                    ? 'var(--status-warn)'
                    : 'var(--status-bad)';
              return (
                <rect
                  key={`bar-${r.date}`}
                  x={xs[i] - barW / 2}
                  y={rectY}
                  width={barW}
                  height={rectH}
                  rx="4"
                  fill={fill}
                  opacity="0.18"
                  className="chart-bar-fade"
                  style={{ animationDelay: `${160 + i * 95}ms` }}
                />
              );
            })}

            {rows.map((r, i) => (
              <text
                key={r.date}
                x={xs[i]}
                y={H - 10}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="12"
                className="tabular"
              >
                {r.short_date}
              </text>
            ))}

            {series.map((s, sIdx) => {
              const pts = rows
                .map((r, i) => `${xs[i].toFixed(1)},${yOf(s.pick(r)).toFixed(1)}`)
                .join(' ');
              const ctlAreaPts =
                s.key === 'ctl' && rows.length >= 2
                  ? `${xs[0].toFixed(1)},${zeroY.toFixed(1)} ${pts} ${xs[rows.length - 1].toFixed(1)},${zeroY.toFixed(1)}`
                  : '';
              const isDashed = s.key === 'atl';
              return (
                <g key={s.key}>
                  {ctlAreaPts && (
                    <polygon
                      points={ctlAreaPts}
                      fill="url(#ctl-area-grad)"
                      className="chart-area-reveal"
                    />
                  )}
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth={isDashed ? '2.2' : '2.8'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={isDashed ? '5 4' : undefined}
                    pathLength={isDashed ? undefined : 1000}
                    className={isDashed ? 'chart-dashed-reveal' : 'chart-line-draw'}
                    style={{ animationDelay: `${sIdx * 160}ms` }}
                    points={pts}
                  />
                  {rows.map((r, i) => {
                    const val = s.pick(r);
                    const y = yOf(val);
                    const yLabel =
                      s.key === 'tsb' && val < 0
                        ? y + 16
                        : s.key === 'atl' && Math.abs(r.atl - r.ctl) < 6 && r.atl <= r.ctl
                          ? y + 16
                          : y - 10;
                    const formatted =
                      s.key === 'tsb'
                        ? `${val > 0 ? '+' : ''}${val.toFixed(1)}`
                        : val.toFixed(1);
                    return (
                      <g
                        key={`${s.key}-${r.date}`}
                        className="chart-dot-pop"
                        style={{ animationDelay: `${sIdx * 160 + 140 + i * 110}ms` }}
                      >
                        <circle
                          cx={xs[i]}
                          cy={y}
                          r="4.8"
                          fill={s.color}
                          stroke="var(--bg-surface)"
                          strokeWidth="2"
                        />
                        <text
                          x={xs[i]}
                          y={yLabel}
                          textAnchor="middle"
                          fill={s.color}
                          fontSize="11.5"
                          fontWeight="700"
                          className="tabular"
                        >
                          {formatted}
                        </text>
                      </g>
                    );
                  })}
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
          <span className="legend-item legend-hint">
            Form 區間：&gt;+5 新鮮 · -10～+5 維持 · -20～-10 最佳訓練
          </span>
        </div>
      </>
    );
  };

  return (
    <section className="dashboard-section" id="section-training" aria-label="訓練狀態（7 天變化）">
      <div className="dashboard-section-head">
        <div>
          <div className="section-title-row">
            <span className="section-eyebrow section-eyebrow-training">SECTION B</span>
            <h2>訓練狀態（7 天變化）</h2>
          </div>
          <p className="section-desc">
            體能狀態 Form (TSB) 同長期體能 Fitness (CTL) 近 7 日演變（{rangeLabel}）
          </p>
        </div>
        <div className="segmented" role="group" aria-label="訓練狀態圖表切換">
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'form_fitness'}
            onClick={() => setChartMode('form_fitness')}
          >
            Form + Fitness
          </button>
          <button
            type="button"
            className="seg-btn"
            data-active={chartMode === 'full'}
            onClick={() => setChartMode('full')}
          >
            加入 Fatigue (ATL)
          </button>
        </div>
      </div>

      <RevealOnShow>
        <div className="kpi-grid-2">
        <article className="card kpi-card kpi-card-featured">
          <div className="kpi-header">
            <span className="kpi-title-with-badge">
              <span>體能狀態 Form (TSB)</span>
              {formZone && <span className={`tone-badge ${formZone.toneClass}`}>{formZone.label}</span>}
            </span>
            <span
              className={`kpi-delta tabular ${
                tsbPrevDiff !== null ? (tsbPrevDiff >= 0 ? 'text-good' : 'text-warn') : ''
              }`}
              id="kpi-tsb-delta"
            >
              {tsbPrevDiff !== null
                ? `${tsbPrevDiff >= 0 ? '+' : ''}${tsbPrevDiff.toFixed(1)} 較尋日`
                : '—'}
            </span>
          </div>
          <div className="kpi-value tabular" id="kpi-tsb">
            {tsb !== undefined ? (
              <AnimatedNumber value={tsb} decimals={1} showPlus duration={1050} />
            ) : (
              '—'
            )}
          </div>
          <TrainingMiniSparkline
            values={rows.map((r) => r.tsb)}
            color="var(--status-good)"
            showZeroLine
          />
          <div className="kpi-sub tabular" id="kpi-tsb-sub">
            {tsb7dDiff !== null
              ? `7日變化 ${tsb7dDiff >= 0 ? '+' : ''}${tsb7dDiff.toFixed(1)}`
              : '7日變化 —'}{' '}
            · 負荷比 ACWR {latest?.acwr ?? '—'} · 疲勞 ATL {latest?.atl ?? '—'}
          </div>
        </article>

        <article className="card kpi-card kpi-card-featured">
          <div className="kpi-header">
            <span>長期體能 Fitness (CTL)</span>
            <span
              className={`kpi-delta tabular ${
                ctl7dDiff !== null ? (ctl7dDiff >= 0 ? 'text-good' : 'text-warn') : ''
              }`}
              id="kpi-ctl-delta"
            >
              {ctl7dDiff !== null
                ? `7日 ${ctl7dDiff >= 0 ? '+' : ''}${ctl7dDiff.toFixed(1)}`
                : '—'}
            </span>
          </div>
          <div className="kpi-value tabular" id="kpi-ctl">
            {ctl !== undefined ? (
              <AnimatedNumber value={ctl} decimals={1} duration={1100} delay={80} />
            ) : (
              '—'
            )}
          </div>
          <TrainingMiniSparkline values={rows.map((r) => r.ctl)} color="var(--accent-blue)" />
          <div className="kpi-sub tabular" id="kpi-ctl-sub">
            {ctlPrevDiff !== null
              ? `較尋日 ${ctlPrevDiff >= 0 ? '+' : ''}${ctlPrevDiff.toFixed(1)}`
              : '較尋日 —'}{' '}
            · 週爬升率 Ramp {latest?.ramp_rate !== undefined ? `${latest.ramp_rate >= 0 ? '+' : ''}${latest.ramp_rate}` : '—'} · 疲勞 ATL {latest?.atl ?? '—'}
          </div>
        </article>
      </div>
      </RevealOnShow>

      <RevealOnShow>
        <article className="card section-chart-card">{renderChart()}</article>
      </RevealOnShow>
    </section>
  );
}
