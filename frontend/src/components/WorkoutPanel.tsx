import { useState } from 'react';
import type { ActivityDto } from '../types/telemetry';
import { AnimatedNumber } from './AnimatedNumber';
import { RevealOnShow } from './RevealOnShow';

interface WorkoutPanelProps {
  activity: ActivityDto | null;
  anon: boolean;
}

const ZONE_COLORS = [
  'var(--accent-blue)',
  'var(--status-good)',
  'var(--status-warn)',
  'var(--chart-rhr)',
  'var(--status-bad)',
];

export function WorkoutPanel({ activity, anon }: WorkoutPanelProps) {
  const splits = activity?.splits || [];
  const [selectedSplit, setSelectedSplit] = useState<number>(
    splits.length > 0 ? splits.length - 1 : 0,
  );

  if (!activity) {
    return (
      <section id="panel-workout" className="tab-panel" role="tabpanel">
        <article className="card">
          <p>過去 24–48 小時內未有記錄到新運動活動。</p>
        </article>
      </section>
    );
  }

  const safeIdx = Math.min(selectedSplit, Math.max(0, splits.length - 1));
  const sel = splits[safeIdx];
  const actTitle = anon ? '戶外有氧訓練' : activity.name;
  const activeZones = (activity.zones || []).filter((z) => z.pct > 0);
  const showElevCheck =
    activity.garmin_elev_m !== null &&
    activity.intervals_elev_m !== null &&
    Math.abs(activity.intervals_elev_m - activity.garmin_elev_m) > 50;

  const renderSplitsChart = () => {
    if (splits.length === 0) return null;
    const W = 680;
    const H = 215;
    const padL = 42;
    const padR = 24;
    const padT = 24;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const hrs = splits.flatMap((s) => [s.avg_hr || 120, s.max_hr || 130]);
    const minHr = Math.max(80, Math.min(...hrs) - 15);
    const maxHr = Math.max(...hrs) + 10;
    const yOf = (v: number) => padT + plotH * (1 - (v - minHr) / (maxHr - minHr));
    const slotW = plotW / splits.length;
    const barW = Math.min(44, slotW * 0.56);

    return (
      <RevealOnShow>
      <article className="card" id="workout-splits-card">
        <div className="section-head">
          <div>
            <h2>每公里分段心率同配速（點擊柱狀圖或列表查看）</h2>
            {sel && (
              <p>
                {sel.km}｜配速 {sel.pace}/km · 均心 {sel.avg_hr ?? '—'} / 最高 {sel.max_hr ?? '—'}{' '}
                bpm · 步頻 {sel.cadence_spm ?? '—'} spm
              </p>
            )}
          </div>
        </div>
        <div className="chart-box">
          <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label="每公里心率分段圖">
            {splits.map((s, i) => {
              const cx = padL + slotW * (i + 0.5);
              const bx = cx - barW / 2;
              const topY = yOf(s.avg_hr || minHr);
              const barH = padT + plotH - topY;
              const fill =
                (s.zone || 1) <= 1
                  ? 'var(--accent-blue)'
                  : s.zone === 2
                    ? 'var(--status-good)'
                    : 'var(--status-warn)';
              const isSel = i === safeIdx;
              return (
                <g
                  key={s.km}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSplit(i)}
                >
                  <rect
                    x={bx}
                    y={topY}
                    width={barW}
                    height={barH}
                    rx="5"
                    fill={fill}
                    opacity={isSel ? 1 : 0.72}
                    stroke={isSel ? 'var(--text-primary)' : 'none'}
                    strokeWidth="2"
                    className="svg-bar-rise"
                    style={{
                      transformOrigin: `${cx}px ${padT + plotH}px`,
                      animationDelay: `${i * 55}ms`,
                    }}
                  />
                  <text
                    x={cx}
                    y={topY - 7}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="12"
                    fontWeight="700"
                    className="tabular chart-dot-pop"
                    style={{ animationDelay: `${180 + i * 55}ms` }}
                  >
                    {s.avg_hr ?? ''}
                  </text>
                  <text
                    x={cx}
                    y={H - 10}
                    textAnchor="middle"
                    fill={isSel ? 'var(--text-primary)' : 'var(--text-muted)'}
                    fontSize="12"
                    fontWeight={isSel ? '700' : '400'}
                  >
                    {s.km}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data-table tabular">
            <thead>
              <tr>
                <th>分段</th>
                <th>距離</th>
                <th>配速</th>
                <th>均心 / 最高</th>
                <th>步頻</th>
                <th>區間</th>
              </tr>
            </thead>
            <tbody>
              {splits.map((s, i) => (
                <tr
                  key={s.km}
                  className={`interactive-row ${i === safeIdx ? 'is-selected' : ''}`}
                  onClick={() => setSelectedSplit(i)}
                >
                  <td>
                    <strong>{s.km}</strong>
                  </td>
                  <td>{s.dist_km}</td>
                  <td>{s.pace}/km</td>
                  <td>
                    {s.avg_hr ?? '—'} / {s.max_hr ?? '—'} bpm
                  </td>
                  <td>{s.cadence_spm ? `${s.cadence_spm} spm` : '—'}</td>
                  <td>
                    <span className={`tone-badge ${(s.zone || 1) <= 2 ? 'tone-good' : 'tone-warn'}`}>
                      Z{s.zone || 1}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
      </RevealOnShow>
    );
  };

  return (
    <section id="panel-workout" className="tab-panel" role="tabpanel">
      <RevealOnShow>
      <article className="card" id="workout-summary-card">
        <div className="section-head">
          <div>
            <h2>
              {actTitle} · {activity.start_local}
            </h2>
            <p>
              {activity.device} · 有氧 TE {activity.aerobic_te ?? '—'} / 無氧 TE{' '}
              {activity.anaerobic_te ?? '—'} {activity.te_label ? `(${activity.te_label})` : ''}
            </p>
          </div>
          {activity.z1_z2_pct !== null && (
            <span className="tone-badge tone-good">{activity.z1_z2_pct}% 穩守 Z1–Z2</span>
          )}
        </div>

        <div className="mini-grid-4">
          <div className="stat-tile">
            <div className="stat-label">距離 / 移動時間</div>
            <div className="stat-main tabular">
              <AnimatedNumber value={activity.distance_km} decimals={2} duration={950} /> km ·{' '}
              {activity.duration_clock}
            </div>
            <div className="stat-note">均速 {activity.pace}/km</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">爬升 / 下降</div>
            <div className="stat-main tabular">
              +<AnimatedNumber value={activity.elev_gain_m} duration={950} delay={60} /> m / -
              <AnimatedNumber value={activity.elev_loss_m} duration={950} delay={90} /> m
            </div>
            <div className="stat-note">
              平均心率 {activity.avg_hr ?? '—'} / 最高 {activity.max_hr ?? '—'}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">功率（均 / NP）</div>
            <div className="stat-main tabular">
              {activity.avg_power ? (
                <>
                  <AnimatedNumber value={activity.avg_power} duration={950} delay={120} /> W /{' '}
                  <AnimatedNumber value={activity.norm_power} duration={950} delay={150} /> W
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="stat-note">
              最高功率 {activity.max_power ? `${activity.max_power} W` : '—'}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">訓練負荷 / 流汗估算</div>
            <div className="stat-main tabular">
              Load{' '}
              <AnimatedNumber
                value={activity.icu_load ?? activity.garmin_load}
                duration={1000}
                delay={180}
              />
            </div>
            <div className="stat-note">
              {activity.calories ?? '—'} kcal · 失水{' '}
              {activity.water_ml ? `${activity.water_ml} ml` : '—'}
            </div>
          </div>
        </div>

        {showElevCheck && (
          <div className="callout-note">
            <strong>雙平台高程核對</strong>：手錶氣壓計實測爬升為{' '}
            <strong>+{activity.garmin_elev_m} m</strong>；Intervals.icu 地圖高程修正顯示 +
            {activity.intervals_elev_m} m（高樓海濱地形容易令 DEM 高估），分析以氣壓計實測為準。
          </div>
        )}

        {activeZones.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="stacked-bar bar-reveal-x">
              {activeZones.map((z) => (
                <div
                  key={z.zone}
                  className="stacked-seg"
                  style={{
                    width: `${z.pct}%`,
                    background: ZONE_COLORS[z.zone - 1] || 'var(--accent-blue)',
                  }}
                  title={`Z${z.zone} ${z.pct}%`}
                >
                  {z.pct >= 8 ? `Z${z.zone} ${z.pct}%` : ''}
                </div>
              ))}
            </div>
            <div className="advice-grid" style={{ marginTop: 10 }}>
              {(activity.zones || []).slice(0, 3).map((z) => (
                <div
                  key={z.zone}
                  className="stat-tile"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span className="legend-item">
                    <span className="swatch" style={{ background: ZONE_COLORS[z.zone - 1] }} />
                    {z.name} ({z.bounds})
                  </span>
                  <strong className="tabular">
                    {z.duration}（{z.pct}%）
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
      </RevealOnShow>

      {renderSplitsChart()}

      <RevealOnShow>
      <article className="card" id="workout-dynamics-card">
        <div className="section-head">
          <div>
            <h2>跑姿動態同環境細節</h2>
            <p>手錶感測器實測步態同溫度數據</p>
          </div>
        </div>
        <div className="mini-grid-6">
          <div className="stat-tile">
            <div className="stat-label">步頻（均 / 最高）</div>
            <div className="stat-main tabular">
              <AnimatedNumber value={activity.cadence_spm} duration={900} /> /{' '}
              <AnimatedNumber value={activity.max_cadence_spm} duration={950} />
            </div>
            <div className="stat-note">spm</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">平均觸地時間</div>
            <div className="stat-main tabular">
              {activity.gct_ms ? (
                <AnimatedNumber value={activity.gct_ms} duration={950} suffix=" ms" />
              ) : (
                '—'
              )}
            </div>
            <div className="stat-note">
              {activity.gct_pct ? `步態佔比 ${activity.gct_pct}%` : 'GCT'}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">平均步幅</div>
            <div className="stat-main tabular">
              {activity.stride_cm ? (
                <AnimatedNumber value={activity.stride_cm} decimals={1} duration={950} suffix=" cm" />
              ) : (
                '—'
              )}
            </div>
            <div className="stat-note">Stride Length</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">垂直振幅</div>
            <div className="stat-main tabular">
              {activity.vertical_osc_cm ? (
                <AnimatedNumber
                  value={activity.vertical_osc_cm}
                  decimals={1}
                  duration={950}
                  suffix=" cm"
                />
              ) : (
                '—'
              )}
            </div>
            <div className="stat-note">垂直比 {activity.vertical_ratio_pct ?? '—'}%</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">環境氣溫</div>
            <div className="stat-main tabular">
              {activity.temp_min ?? '—'}–{activity.temp_max ?? '—'}°C
            </div>
            <div className="stat-note">均溫 {activity.temp_avg ?? '—'}°C</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">主觀強度 RPE</div>
            <div className="stat-main tabular">
              {activity.rpe ? (
                <>
                  <AnimatedNumber value={activity.rpe} duration={850} /> / 10
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="stat-note">Feel {activity.feel ?? '—'}</div>
          </div>
        </div>
      </article>
      </RevealOnShow>
    </section>
  );
}
