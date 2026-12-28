import { useMemo, useState } from 'react';
import type { MonthlyTrainingRowDto, YearlyTrainingSummaryDto } from '../types/telemetry';
import { formatKmCompact, SPORT_META } from '../utils/sports';
import { AnimatedNumber } from './AnimatedNumber';
import { RevealOnShow } from './RevealOnShow';
import { SportIcon } from './SportIcon';

interface MonthlyHistorySectionProps {
  years: YearlyTrainingSummaryDto[];
  selectedYear: number;
  activeCalendarYear: number;
  activeCalendarMonth: number;
  onSelectYear: (year: number) => void;
  onJumpToMonth: (year: number, month: number) => void;
}

type ChartSportFilter = 'all' | 'run' | 'swim' | 'trail_run' | 'bike';

const CHART_FILTERS: { key: ChartSportFilter; label: string }[] = [
  { key: 'all', label: '四項合計' },
  { key: 'run', label: '跑步' },
  { key: 'swim', label: '游水' },
  { key: 'trail_run', label: '越野跑' },
  { key: 'bike', label: '單車' },
];

export function MonthlyHistorySection({
  years,
  selectedYear,
  activeCalendarYear,
  activeCalendarMonth,
  onSelectYear,
  onJumpToMonth,
}: MonthlyHistorySectionProps) {
  const [chartSport, setChartSport] = useState<ChartSportFilter>('all');

  const currentYearData = useMemo(() => {
    if (!years.length) return null;
    return years.find((y) => y.year === selectedYear) || years[0];
  }, [years, selectedYear]);

  const maxBarValue = useMemo(() => {
    if (!currentYearData) return 1;
    let maxVal = 0;
    for (const m of currentYearData.months) {
      const val =
        chartSport === 'all'
          ? m.run_km + m.swim_km + m.trail_run_km + m.bike_km
          : chartSport === 'run'
            ? m.run_km
            : chartSport === 'swim'
              ? m.swim_km
              : chartSport === 'trail_run'
                ? m.trail_run_km
                : m.bike_km;
      if (val > maxVal) maxVal = val;
    }
    return maxVal > 0 ? maxVal : 1;
  }, [currentYearData, chartSport]);

  if (!currentYearData) {
    return (
      <section className="card history-card" aria-label="歷年按月訓練總里數">
        <div className="section-head">
          <div>
            <h2>歷年按月訓練總里數（跑步・游水・越野跑・單車）</h2>
            <p>暫時未有歷史訓練數據，請確認 Intervals.icu 已連線。</p>
          </div>
        </div>
      </section>
    );
  }

  const primaryFourTotalKm =
    currentYearData.run_km +
    currentYearData.swim_km +
    currentYearData.trail_run_km +
    currentYearData.bike_km;

  const getMonthDisplayValue = (m: MonthlyTrainingRowDto) => {
    if (chartSport === 'run') return m.run_km;
    if (chartSport === 'swim') return m.swim_km;
    if (chartSport === 'trail_run') return m.trail_run_km;
    if (chartSport === 'bike') return m.bike_km;
    return m.run_km + m.swim_km + m.trail_run_km + m.bike_km;
  };

  return (
    <section className="card history-card" id="historical-monthly-section" aria-label="歷年按月訓練總里數">
      <div className="section-head history-head">
        <div>
          <h2>歷年按月訓練總里數</h2>
          <p>
            按年份及月份結算跑步、游水、越野跑、單車總里數（點擊任何月份可直接跳轉下方行事曆）
          </p>
        </div>

        <div className="year-pill-bar" role="tablist" aria-label="選擇年份">
          {years.map((y) => (
            <button
              key={y.year}
              type="button"
              role="tab"
              aria-selected={y.year === currentYearData.year}
              className={`year-pill tabular ${y.year === currentYearData.year ? 'is-active' : ''}`}
              onClick={() => onSelectYear(y.year)}
            >
              {y.year}
            </button>
          ))}
        </div>
      </div>

      {/* Annual KPI cards for the 4 core sports + annual total */}
      <RevealOnShow threshold={0.05} rootMargin="0px">
      <div className="history-kpi-grid">
        <div className="sport-kpi-card" style={{ ['--sport-color' as string]: SPORT_META.run.color }}>
          <div className="sport-kpi-head">
            <span className="sport-kpi-icon"><SportIcon sport="run" size={16} /></span>
            <span className="sport-kpi-name">跑步</span>
          </div>
          <div className="sport-kpi-val tabular">
            <AnimatedNumber
              value={currentYearData.run_km}
              decimals={1}
              stripTrailingZero
              duration={1000}
            />{' '}
            <small>km</small>
          </div>
          <div className="sport-kpi-sub tabular">
            {currentYearData.months.reduce((a, b) => a + b.run.count, 0)} 課 ·{' '}
            {currentYearData.year} 年結
          </div>
        </div>

        <div className="sport-kpi-card" style={{ ['--sport-color' as string]: SPORT_META.swim.color }}>
          <div className="sport-kpi-head">
            <span className="sport-kpi-icon"><SportIcon sport="swim" size={16} /></span>
            <span className="sport-kpi-name">游水</span>
          </div>
          <div className="sport-kpi-val tabular">
            <AnimatedNumber
              value={currentYearData.swim_km}
              decimals={2}
              duration={1050}
              delay={60}
            />{' '}
            <small>km</small>
          </div>
          <div className="sport-kpi-sub tabular">
            {currentYearData.months.reduce((a, b) => a + b.swim.count, 0)} 課 ·{' '}
            {currentYearData.year} 年結
          </div>
        </div>

        <div className="sport-kpi-card" style={{ ['--sport-color' as string]: SPORT_META.trail_run.color }}>
          <div className="sport-kpi-head">
            <span className="sport-kpi-icon"><SportIcon sport="trail_run" size={16} /></span>
            <span className="sport-kpi-name">越野跑</span>
          </div>
          <div className="sport-kpi-val tabular">
            <AnimatedNumber
              value={currentYearData.trail_run_km}
              decimals={1}
              stripTrailingZero
              duration={1050}
              delay={110}
            />{' '}
            <small>km</small>
          </div>
          <div className="sport-kpi-sub tabular">
            {currentYearData.months.reduce((a, b) => a + b.trail_run.count, 0)} 課 ·{' '}
            {currentYearData.year} 年結
          </div>
        </div>

        <div className="sport-kpi-card" style={{ ['--sport-color' as string]: SPORT_META.bike.color }}>
          <div className="sport-kpi-head">
            <span className="sport-kpi-icon"><SportIcon sport="bike" size={16} /></span>
            <span className="sport-kpi-name">單車</span>
          </div>
          <div className="sport-kpi-val tabular">
            <AnimatedNumber
              value={currentYearData.bike_km}
              decimals={1}
              stripTrailingZero
              duration={1100}
              delay={160}
            />{' '}
            <small>km</small>
          </div>
          <div className="sport-kpi-sub tabular">
            {currentYearData.months.reduce((a, b) => a + b.bike.count, 0)} 課 ·{' '}
            {currentYearData.year} 年結
          </div>
        </div>

        <div className="sport-kpi-card sport-kpi-total">
          <div className="sport-kpi-head">
            <span className="sport-kpi-name">{currentYearData.year} 全年總覽</span>
          </div>
          <div className="sport-kpi-val tabular">
            <AnimatedNumber
              value={primaryFourTotalKm}
              decimals={1}
              stripTrailingZero
              duration={1150}
              delay={200}
            />{' '}
            <small>km</small>
          </div>
          <div className="sport-kpi-sub tabular">
            {currentYearData.total_duration_compact} · {currentYearData.activity_count} 課 · Load{' '}
            {currentYearData.total_load.toLocaleString()}
          </div>
        </div>
      </div>
      </RevealOnShow>

      {/* Monthly Bar Chart (Jan - Dec) */}
      <RevealOnShow>
      <div className="history-chart-box">
        <div className="history-chart-toolbar">
          <span className="history-chart-title">
            {currentYearData.year} 年 1–12 月里數分佈（km）
          </span>
          <div className="segmented-compact" role="tablist" aria-label="圖表項目篩選">
            {CHART_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={chartSport === f.key}
                className={`seg-btn ${chartSport === f.key ? 'active' : ''}`}
                onClick={() => setChartSport(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div
          key={`bars-${currentYearData.year}-${chartSport}`}
          className="monthly-bars-grid"
          role="list"
          aria-label="每月里數柱狀圖"
        >
          {currentYearData.months.map((m, idx) => {
            const val = getMonthDisplayValue(m);
            const totalPct = Math.min(100, (val / maxBarValue) * 100);
            const isSelectedMonth =
              m.year === activeCalendarYear && m.month === activeCalendarMonth;

            return (
              <button
                key={m.month_key}
                type="button"
                className={`month-bar-col ${isSelectedMonth ? 'is-selected' : ''}`}
                onClick={() => onJumpToMonth(m.year, m.month)}
                title={`${m.year}年${m.month}月：跑步 ${m.run_km} km、游水 ${m.swim_km} km、越野跑 ${m.trail_run_km} km、單車 ${m.bike_km} km（點擊跳轉行事曆）`}
              >
                <span className="month-bar-val tabular">
                  {val > 0 ? formatKmCompact(val, chartSport === 'swim' ? 2 : 1) : ''}
                </span>
                <div className="month-bar-track">
                  {chartSport === 'all' ? (
                    <div
                      className="month-bar-stack bar-rise-y"
                      style={{
                        height: `${val > 0 ? Math.max(4, totalPct) : 0}%`,
                        animationDelay: `${idx * 45}ms`,
                      }}
                    >
                      {m.bike_km > 0 && (
                        <span
                          className="bar-seg"
                          style={{
                            flexGrow: m.bike_km,
                            background: SPORT_META.bike.color,
                          }}
                        />
                      )}
                      {m.trail_run_km > 0 && (
                        <span
                          className="bar-seg"
                          style={{
                            flexGrow: m.trail_run_km,
                            background: SPORT_META.trail_run.color,
                          }}
                        />
                      )}
                      {m.swim_km > 0 && (
                        <span
                          className="bar-seg"
                          style={{
                            flexGrow: m.swim_km,
                            background: SPORT_META.swim.color,
                          }}
                        />
                      )}
                      {m.run_km > 0 && (
                        <span
                          className="bar-seg"
                          style={{
                            flexGrow: m.run_km,
                            background: SPORT_META.run.color,
                          }}
                        />
                      )}
                    </div>
                  ) : (
                    <div
                      className="month-bar-single bar-rise-y"
                      style={{
                        height: `${val > 0 ? Math.max(4, totalPct) : 0}%`,
                        background: SPORT_META[chartSport].color,
                        animationDelay: `${idx * 45}ms`,
                      }}
                    />
                  )}
                </div>
                <span className="month-bar-label tabular">{m.month}月</span>
              </button>
            );
          })}
        </div>

        <div className="history-legend">
          <span>
            <i className="legend-dot" style={{ background: SPORT_META.run.color }} />
            跑步
          </span>
          <span>
            <i className="legend-dot" style={{ background: SPORT_META.swim.color }} />
            游水
          </span>
          <span>
            <i className="legend-dot" style={{ background: SPORT_META.trail_run.color }} />
            越野跑
          </span>
          <span>
            <i className="legend-dot" style={{ background: SPORT_META.bike.color }} />
            單車
          </span>
        </div>
      </div>
      </RevealOnShow>

      {/* Detailed Monthly Table */}
      <div className="table-wrap history-table-wrap">
        <table className="history-table">
          <thead>
            <tr>
              <th>月份</th>
              <th className="num">跑步 (km)</th>
              <th className="num">游水 (km)</th>
              <th className="num">越野跑 (km)</th>
              <th className="num">單車 (km)</th>
              <th className="num">四項合計 (km)</th>
              <th className="num">訓練時數</th>
              <th className="num">次數</th>
              <th className="num">總負荷</th>
              <th className="num">總爬升</th>
            </tr>
          </thead>
          <tbody>
            {currentYearData.months.map((m) => {
              const fourSum = m.run_km + m.swim_km + m.trail_run_km + m.bike_km;
              const isSelectedMonth =
                m.year === activeCalendarYear && m.month === activeCalendarMonth;
              const isEmpty = m.activity_count === 0;
              return (
                <tr
                  key={m.month_key}
                  className={`history-row ${isSelectedMonth ? 'is-active-month' : ''} ${isEmpty ? 'is-empty-month' : ''}`}
                  onClick={() => onJumpToMonth(m.year, m.month)}
                  title={`點擊查看 ${m.year} 年 ${m.month} 月訓練行事曆`}
                >
                  <td className="tabular month-cell">
                    <strong>{m.year}-{String(m.month).padStart(2, '0')}</strong>
                    {isSelectedMonth && <span className="month-viewing-tag">行事曆檢視中</span>}
                  </td>
                  <td className="num tabular sport-val-run">
                    {m.run_km > 0 ? formatKmCompact(m.run_km, 1) : '—'}
                  </td>
                  <td className="num tabular sport-val-swim">
                    {m.swim_km > 0 ? formatKmCompact(m.swim_km, 2) : '—'}
                  </td>
                  <td className="num tabular sport-val-trail">
                    {m.trail_run_km > 0 ? formatKmCompact(m.trail_run_km, 1) : '—'}
                  </td>
                  <td className="num tabular sport-val-bike">
                    {m.bike_km > 0 ? formatKmCompact(m.bike_km, 1) : '—'}
                  </td>
                  <td className="num tabular">
                    <strong>{fourSum > 0 ? formatKmCompact(fourSum, 1) : '—'}</strong>
                  </td>
                  <td className="num tabular">
                    {m.total_seconds > 0 ? m.total_duration_compact : '—'}
                  </td>
                  <td className="num tabular">{m.activity_count > 0 ? m.activity_count : '—'}</td>
                  <td className="num tabular">{m.total_load > 0 ? m.total_load : '—'}</td>
                  <td className="num tabular">
                    {m.total_elevation_m > 0 ? `${m.total_elevation_m.toLocaleString()}m` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="history-total-row">
              <td className="tabular">
                <strong>{currentYearData.year} 全年合計</strong>
              </td>
              <td className="num tabular sport-val-run">
                <strong>{formatKmCompact(currentYearData.run_km, 1)}</strong>
              </td>
              <td className="num tabular sport-val-swim">
                <strong>{formatKmCompact(currentYearData.swim_km, 2)}</strong>
              </td>
              <td className="num tabular sport-val-trail">
                <strong>{formatKmCompact(currentYearData.trail_run_km, 1)}</strong>
              </td>
              <td className="num tabular sport-val-bike">
                <strong>{formatKmCompact(currentYearData.bike_km, 1)}</strong>
              </td>
              <td className="num tabular">
                <strong>{formatKmCompact(primaryFourTotalKm, 1)}</strong>
              </td>
              <td className="num tabular">
                <strong>{currentYearData.total_duration_compact}</strong>
              </td>
              <td className="num tabular">
                <strong>{currentYearData.activity_count}</strong>
              </td>
              <td className="num tabular">
                <strong>{currentYearData.total_load.toLocaleString()}</strong>
              </td>
              <td className="num tabular">
                <strong>
                  {currentYearData.total_elevation_m > 0
                    ? `${currentYearData.total_elevation_m.toLocaleString()}m`
                    : '—'}
                </strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
