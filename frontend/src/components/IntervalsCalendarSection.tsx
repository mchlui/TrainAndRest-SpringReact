import { useMemo, useState } from 'react';
import type {
  CalendarActivityDto,
  CalendarDayDto,
  CalendarMonthDto,
  CalendarWeekDto,
} from '../types/telemetry';
import { formatKmCompact, getSportMeta } from '../utils/sports';
import { RevealOnShow } from './RevealOnShow';
import { SportIcon } from './SportIcon';

interface IntervalsCalendarSectionProps {
  calendar: CalendarMonthDto | null;
  availableYears: number[];
  loading: boolean;
  onChangeMonth: (year: number, month: number) => void;
  onGoToday: () => void;
}

const WEEKDAY_HEADERS = [
  { en: 'MONDAY', zh: '星期一' },
  { en: 'TUESDAY', zh: '星期二' },
  { en: 'WEDNESDAY', zh: '星期三' },
  { en: 'THURSDAY', zh: '星期四' },
  { en: 'FRIDAY', zh: '星期五' },
  { en: 'SATURDAY', zh: '星期六' },
  { en: 'SUNDAY', zh: '星期日' },
];

const SHORT_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Intervals.icu-inspired HR zone palette (Z1 -> Z7)
const HR_ZONE_COLORS = [
  '#19a99d', // Z1 Recovery (teal)
  '#2db84d', // Z2 Aerobic (green)
  '#c9b722', // Z3 Tempo (yellow-olive)
  '#e58a24', // Z4 Threshold (orange)
  '#d94a3d', // Z5 VO2Max (red)
  '#a64ac9', // Z6 Anaerobic (purple)
  '#7e57c2', // Z7 Neuromuscular
];

const HR_ZONE_LABELS = ['Z1 恢復', 'Z2 有氧', 'Z3 節奏', 'Z4 閾值', 'Z5 無氧', 'Z6 極限', 'Z7 衝刺'];

const SPORT_FILTERS = [
  { key: 'all', label: '全部訓練' },
  { key: 'run', label: '跑步' },
  { key: 'swim', label: '游水' },
  { key: 'trail_run', label: '越野跑' },
  { key: 'bike', label: '單車' },
  { key: 'other', label: '其他' },
] as const;

function formatDayHeader(day: CalendarDayDto): string {
  const parts = day.date.split('-');
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const wd = SHORT_WEEKDAYS[Math.max(0, Math.min(6, day.day_of_week - 1))];
  return `${wd} ${day.day_of_month} ${SHORT_MONTHS[mIdx]}`;
}

function feelEmoji(feel: number | null): string {
  if (feel == null) return '';
  if (feel <= 1) return '😄';
  if (feel === 2) return '🙂';
  if (feel === 3) return '😐';
  if (feel === 4) return '😕';
  return '😫';
}

function formToneClass(tsb: number | null): string {
  if (tsb == null) return '';
  if (tsb >= 5) return 'icu-form-fresh';
  if (tsb >= -10) return 'icu-form-grey';
  if (tsb >= -30) return 'icu-form-optimal';
  return 'icu-form-risk';
}

export function IntervalsCalendarSection({
  calendar,
  availableYears,
  loading,
  onChangeMonth,
  onGoToday,
}: IntervalsCalendarSectionProps) {
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [newestFirst, setNewestFirst] = useState<boolean>(true);
  const [selectedActivity, setSelectedActivity] = useState<CalendarActivityDto | null>(null);

  const yearOptions = useMemo(() => {
    const set = new Set<number>(availableYears);
    if (calendar?.year) set.add(calendar.year);
    if (calendar?.today && calendar.today.length >= 4) {
      const todayYear = Number(calendar.today.slice(0, 4));
      if (!Number.isNaN(todayYear)) set.add(todayYear);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [availableYears, calendar]);

  const orderedWeeks = useMemo<CalendarWeekDto[]>(() => {
    if (!calendar?.weeks) return [];
    return newestFirst ? [...calendar.weeks].reverse() : calendar.weeks;
  }, [calendar, newestFirst]);

  if (!calendar) {
    return (
      <section className="card calendar-shell" aria-label="訓練行事曆">
        <div className="section-head">
          <div>
            <h2>訓練行事曆（Intervals.icu 檢視）</h2>
            <p>{loading ? '正在載入訓練行事曆…' : '暫時未有行事曆數據。'}</p>
          </div>
        </div>
      </section>
    );
  }

  const handlePrevMonth = () => {
    if (calendar.month === 1) onChangeMonth(calendar.year - 1, 12);
    else onChangeMonth(calendar.year, calendar.month - 1);
  };

  const handleNextMonth = () => {
    if (calendar.month === 12) onChangeMonth(calendar.year + 1, 1);
    else onChangeMonth(calendar.year, calendar.month + 1);
  };

  return (
    <section className="card calendar-shell" id="intervals-calendar-section" aria-label="訓練行事曆">
      <div className="calendar-topbar">
        <div className="calendar-nav-group">
          <button
            type="button"
            className="btn cal-nav-btn"
            onClick={handlePrevMonth}
            disabled={loading}
            aria-label="上一個月"
          >
            ‹ 上月
          </button>

          <div className="calendar-ym-selects">
            <select
              className="cal-select tabular"
              aria-label="選擇年份"
              value={calendar.year}
              disabled={loading}
              onChange={(e) => onChangeMonth(Number(e.target.value), calendar.month)}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
            <select
              className="cal-select tabular"
              aria-label="選擇月份"
              value={calendar.month}
              disabled={loading}
              onChange={(e) => onChangeMonth(calendar.year, Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m} 月
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn cal-nav-btn"
            onClick={handleNextMonth}
            disabled={loading}
            aria-label="下一個月"
          >
            下月 ›
          </button>

          <button
            type="button"
            className="btn cal-nav-btn"
            onClick={onGoToday}
            disabled={loading}
          >
            本月
          </button>

          {loading && <span className="cal-loading-pill">載入中…</span>}
        </div>

        <div className="calendar-controls-right">
          <div className="segmented-compact" role="tablist" aria-label="運動項目篩選">
            {SPORT_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={sportFilter === f.key}
                className={`seg-btn ${sportFilter === f.key ? 'active' : ''}`}
                onClick={() => setSportFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn cal-order-btn"
            onClick={() => setNewestFirst((v) => !v)}
            title="切換週次排序（Intervals.icu 預設最新週置頂）"
          >
            {newestFirst ? '排序：最新週置頂' : '排序：順時序'}
          </button>
        </div>
      </div>

      {/* 8-Column Intervals.icu Calendar Grid */}
      <RevealOnShow threshold={0.04} rootMargin="0px 0px -20px 0px">
      <div className="icu-cal-scroll">
        <div className="icu-cal-grid">
          {/* Header row */}
          <div className="icu-cal-head-cell icu-cal-head-week tabular">
            {SHORT_MONTHS[calendar.month - 1].toUpperCase()} {calendar.year}
          </div>
          {WEEKDAY_HEADERS.map((wd) => (
            <div key={wd.en} className="icu-cal-head-cell">
              <span className="icu-wd-en">{wd.en}</span>
              <span className="icu-wd-zh">{wd.zh}</span>
            </div>
          ))}

          {/* Week rows */}
          {orderedWeeks.map((week) => (
            <div key={week.start_date} className="icu-week-row">
              {/* Left column: Weekly summary */}
              <aside className="icu-week-summary">
                <div className="icu-week-title-row">
                  <strong className="tabular">Week {week.week_number}</strong>
                  <span className="icu-week-dates tabular">
                    {week.start_date.slice(5)}–{week.end_date.slice(5)}
                  </span>
                </div>

                <div className="icu-week-metrics tabular">
                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Total</span>
                    <strong className="icu-wm-val">{week.total_duration_compact}</strong>
                  </div>
                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Load</span>
                    <strong className="icu-wm-val">{week.total_load}</strong>
                  </div>

                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">kcal</span>
                    <strong className="icu-wm-val">
                      {week.total_calories > 0 ? week.total_calories.toLocaleString() : '0'}
                    </strong>
                  </div>
                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">▲ 爬升</span>
                    <strong className="icu-wm-val">{week.total_elevation_m}m</strong>
                  </div>

                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Fitness</span>
                    <strong className="icu-wm-val icu-ctl">
                      {week.fitness_ctl != null ? Math.round(week.fitness_ctl) : '—'}
                    </strong>
                  </div>
                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Fatigue</span>
                    <strong className="icu-wm-val icu-atl">
                      {week.fatigue_atl != null ? Math.round(week.fatigue_atl) : '—'}
                    </strong>
                  </div>

                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Form</span>
                    <strong className={`icu-wm-val ${formToneClass(week.form_tsb)}`}>
                      {week.form_tsb != null ? Math.round(week.form_tsb) : '—'}
                    </strong>
                  </div>
                  <div className="icu-wm-pair">
                    <span className="icu-wm-label">Ramp</span>
                    <strong className="icu-wm-val">
                      {week.ramp_rate != null ? week.ramp_rate.toFixed(1) : '—'}
                    </strong>
                  </div>
                </div>

                {week.sport_totals.length > 0 && (
                  <div className="icu-week-sports tabular">
                    <div className="icu-ws-head">
                      <span />
                      <span>Time</span>
                      <span>Dist</span>
                      <span>Load</span>
                    </div>
                    {week.sport_totals.map((sp) => {
                      const meta = getSportMeta(sp.sport);
                      return (
                        <div key={sp.sport} className="icu-ws-row" title={sp.sport_label}>
                          <span className="icu-ws-icon" style={{ color: meta.color }}>
                            <SportIcon sport={sp.sport} size={13} />
                          </span>
                          <span>{sp.duration_compact}</span>
                          <span>
                            {sp.distance_km > 0
                              ? `${formatKmCompact(sp.distance_km, sp.sport === 'swim' ? 1 : 1)} km`
                              : '—'}
                          </span>
                          <span>{sp.load > 0 ? sp.load : '—'}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </aside>

              {/* 7 Day cells */}
              {week.days.map((day) => {
                const visibleActs =
                  sportFilter === 'all'
                    ? day.activities
                    : day.activities.filter((a) => a.sport === sportFilter);
                const w = day.wellness;
                const hasWellness =
                  w != null &&
                  (w.sleep_compact != null ||
                    w.rhr != null ||
                    w.hrv != null ||
                    w.steps != null);

                return (
                  <div
                    key={day.date}
                    className={`icu-day-cell ${day.in_month ? '' : 'is-outside'} ${day.is_today ? 'is-today' : ''}`}
                  >
                    <div className="icu-day-head">
                      <span className="icu-day-date tabular">{formatDayHeader(day)}</span>
                      {day.is_today && <span className="icu-today-pill">今日</span>}
                    </div>

                    {hasWellness && w && (
                      <div className="icu-wellness-strip tabular">
                        {(w.sleep_compact || w.sleep_score != null || w.weight_kg != null) && (
                          <div className="icu-w-line">
                            {w.sleep_compact && (
                              <span className="icu-w-sleep" title="睡眠時間">
                                ☾ {w.sleep_compact}
                              </span>
                            )}
                            {w.sleep_score != null && (
                              <span className="icu-w-score" title="睡眠評分">
                                {w.sleep_score}
                              </span>
                            )}
                            {w.sleep_quality != null && (
                              <span className="icu-w-q" title="睡眠質素">
                                Q{w.sleep_quality}
                              </span>
                            )}
                            {w.weight_kg != null && (
                              <span className="icu-w-muted">{w.weight_kg}kg</span>
                            )}
                          </div>
                        )}
                        {(w.rhr != null || w.hrv != null || w.steps != null) && (
                          <div className="icu-w-line">
                            {w.rhr != null && (
                              <span className="icu-w-hr" title="靜息心率">
                                ♥ {w.rhr}
                              </span>
                            )}
                            {w.hrv != null && (
                              <span className="icu-w-hrv" title="HRV">
                                {Math.round(w.hrv)} ms
                              </span>
                            )}
                            {w.steps != null && w.steps > 0 && (
                              <span className="icu-w-steps" title="步數">
                                👣 {w.steps.toLocaleString()}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Stacked Intervals.icu-style Activity Cards */}
                    <div className="icu-day-activities">
                      {visibleActs.map((act) => {
                        const meta = getSportMeta(act.sport);
                        return (
                          <button
                            key={act.id || `${act.date}-${act.start_local}-${act.name}`}
                            type="button"
                            className="icu-act-card"
                            onClick={() => setSelectedActivity(act)}
                          >
                            <div
                              className="icu-act-head tabular"
                              style={{ backgroundColor: meta.color }}
                            >
                              <span className="icu-act-head-left">
                                <SportIcon sport={act.sport} size={13} />
                                <strong>{act.duration_compact}</strong>
                              </span>
                              {act.distance_km > 0 && (
                                <span className="icu-act-dist">
                                  {formatKmCompact(act.distance_km, act.sport === 'swim' ? 2 : 1)} km
                                </span>
                              )}
                            </div>

                            <div className="icu-act-body tabular">
                              {(act.avg_hr != null || act.pace_or_speed) && (
                                <div className="icu-act-hr-pace">
                                  {act.avg_hr != null && <span>{act.avg_hr}bpm</span>}
                                  {act.pace_or_speed && <span>{act.pace_or_speed}</span>}
                                </div>
                              )}

                              <div className="icu-act-meta-row">
                                {act.load != null && (
                                  <span className="icu-act-load">Load {act.load}</span>
                                )}
                                {act.elev_gain_m != null && act.elev_gain_m >= 20 && (
                                  <span className="icu-act-elev">▲{act.elev_gain_m}m</span>
                                )}
                              </div>

                              {act.gap && (
                                <div className="icu-act-gap">GAP {act.gap}</div>
                              )}

                              {(act.rpe != null || act.feel != null) && (
                                <div className="icu-act-rpe">
                                  {act.rpe != null && <span>RPE {act.rpe}</span>}
                                  {act.feel != null && <span>{feelEmoji(act.feel)}</span>}
                                </div>
                              )}

                              {/* Intervals.icu signature HR Zone distribution bar */}
                              {act.hr_zone_pcts && act.hr_zone_pcts.length > 0 && (
                                <div
                                  className="icu-zone-strip"
                                  aria-label="心率區間分佈"
                                  title={act.hr_zone_pcts
                                    .map((p, i) => `Z${i + 1}: ${p}%`)
                                    .filter((_, i) => act.hr_zone_pcts[i] > 0)
                                    .join(' · ')}
                                >
                                  {act.hr_zone_pcts.map((pct, idx) => {
                                    if (pct <= 0) return null;
                                    const barHeight = Math.min(100, Math.max(24, 22 + idx * 14));
                                    return (
                                      <span
                                        key={idx}
                                        className="icu-zone-bar"
                                        style={{
                                          flexGrow: pct,
                                          height: `${barHeight}%`,
                                          backgroundColor:
                                            HR_ZONE_COLORS[idx] || HR_ZONE_COLORS[HR_ZONE_COLORS.length - 1],
                                        }}
                                      />
                                    );
                                  })}
                                </div>
                              )}

                              <div className="icu-act-name" title={act.name}>
                                {act.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      </RevealOnShow>

      {/* Activity Quick-Inspect Modal */}
      {selectedActivity && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="訓練詳情"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedActivity(null);
          }}
        >
          <div className="modal-card cal-detail-modal">
            <div className="cal-detail-head">
              <div className="cal-detail-title-wrap">
                <span
                  className="cal-detail-sport-badge"
                  style={{ backgroundColor: getSportMeta(selectedActivity.sport).color }}
                >
                  <SportIcon sport={selectedActivity.sport} size={14} />
                  {selectedActivity.sport_label}
                </span>
                <h3>{selectedActivity.name}</h3>
                <p className="tabular">
                  {selectedActivity.start_local} · 類型：{selectedActivity.raw_type}
                </p>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => setSelectedActivity(null)}
              >
                關閉
              </button>
            </div>

            <div className="cal-detail-grid tabular">
              <div className="cal-detail-item">
                <span>距離</span>
                <strong>
                  {selectedActivity.distance_km > 0
                    ? `${formatKmCompact(selectedActivity.distance_km, 2)} km`
                    : '—'}
                </strong>
              </div>
              <div className="cal-detail-item">
                <span>時長</span>
                <strong>{selectedActivity.duration_compact}</strong>
              </div>
              <div className="cal-detail-item">
                <span>配速／均速</span>
                <strong>{selectedActivity.pace_or_speed || '—'}</strong>
              </div>
              <div className="cal-detail-item">
                <span>GAP 等效配速</span>
                <strong>{selectedActivity.gap || '—'}</strong>
              </div>
              <div className="cal-detail-item">
                <span>平均／最高心率</span>
                <strong>
                  {selectedActivity.avg_hr != null ? `${selectedActivity.avg_hr} bpm` : '—'}
                  {selectedActivity.max_hr != null ? ` / ${selectedActivity.max_hr}` : ''}
                </strong>
              </div>
              <div className="cal-detail-item">
                <span>訓練負荷 (Load)</span>
                <strong>{selectedActivity.load != null ? selectedActivity.load : '—'}</strong>
              </div>
              <div className="cal-detail-item">
                <span>
                  總爬升
                  {selectedActivity.elev_source === 'garmin' ? '（Garmin 氣壓計）' : ''}
                </span>
                <strong>
                  {selectedActivity.elev_gain_m != null ? `${selectedActivity.elev_gain_m} m` : '—'}
                </strong>
                {selectedActivity.garmin_elev_m != null &&
                  selectedActivity.intervals_elev_m != null &&
                  Math.abs(selectedActivity.intervals_elev_m - selectedActivity.garmin_elev_m) > 50 && (
                    <small className="cal-detail-sub">
                      Intervals DEM 估算 {selectedActivity.intervals_elev_m} m（已以手錶氣壓計為準）
                    </small>
                  )}
              </div>
              <div className="cal-detail-item">
                <span>卡路里 / 強度</span>
                <strong>
                  {selectedActivity.calories != null ? `${selectedActivity.calories} kcal` : '—'}
                  {selectedActivity.intensity_pct != null ? ` · ${selectedActivity.intensity_pct}%` : ''}
                </strong>
              </div>
            </div>

            {selectedActivity.hr_zone_pcts && selectedActivity.hr_zone_pcts.length > 0 && (
              <div className="cal-detail-zones">
                <h4>心率區間分佈</h4>
                <div className="cal-detail-zone-list tabular">
                  {selectedActivity.hr_zone_pcts.map((pct, idx) => (
                    <div key={idx} className="cal-detail-zone-row">
                      <span className="cal-dz-label">{HR_ZONE_LABELS[idx] || `Z${idx + 1}`}</span>
                      <div className="cal-dz-track">
                        <div
                          className="cal-dz-fill"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor:
                              HR_ZONE_COLORS[idx] || HR_ZONE_COLORS[HR_ZONE_COLORS.length - 1],
                          }}
                        />
                      </div>
                      <span className="cal-dz-pct">{pct.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
