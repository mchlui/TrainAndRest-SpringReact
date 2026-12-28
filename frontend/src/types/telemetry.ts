export interface WindowDto {
  yesterday: string;
  today: string;
}

export interface SourceStatusDto {
  ok: boolean;
  error: string | null;
}

export interface SourcesDto {
  intervals: SourceStatusDto;
  garmin: SourceStatusDto;
}

export interface MetaDto {
  fetched_at_local: string;
  last_watch_sync: string;
  timezone: string;
  window: WindowDto;
  athlete_name: string;
  device: string;
  anonymous: boolean;
  read_only: boolean;
  from_cache: boolean;
  key_source: 'browser_local' | 'server_env' | string;
  sources: SourcesDto;
}

export interface BadgeDto {
  text: string;
  tone: 'good' | 'warn' | 'bad' | string;
}

export interface CoachingDto {
  readiness_score: number;
  readiness_level?: 'PRIME' | 'HIGH' | 'MODERATE' | 'LOW' | 'POOR' | string;
  readiness_source?: 'garmin_native' | 'garmin_model' | string;
  badges: BadgeDto[];
  headline: string;
  training_tips: string[];
  recovery_tips: string[];
  technique_tips: string[];
}

export interface TimelineRowDto {
  date: string;
  short_date: string;
  ctl: number;
  atl: number;
  tsb: number;
  acwr: number;
  ramp_rate: number;
  hrv: number | null;
  rhr: number | null;
  sleep_seconds: number | null;
  sleep_hk: string;
  sleep_score: number | null;
  steps: number | null;
  floors: number | null;
  vo2max: number | null;
  stress: number | null;
  spo2_avg: number | null;
  spo2_min: number | null;
  spo2_sleep?: number | null;
  bb_max: number | null;
  bb_latest: number | null;
  bb_charged: number | null;
  bb_drained: number | null;
}

export interface Vo2MaxRankDto {
  value: number;
  level: 'POOR' | 'FAIR' | 'GOOD' | 'EXCELLENT' | 'SUPERIOR' | string;
  level_zh: string;
  percentile_label: string;
  age_group: string | null;
  gender: 'M' | 'F' | null;
  fair_min: number;
  good_min: number;
  excellent_min: number;
  superior_min: number;
  gauge_pct: number;
}

export interface RunningPbDto {
  key: '10k' | 'hm' | 'fm' | string;
  label: string;
  distance_km: number;
  actual_distance_km?: number | null;
  seconds: number | null;
  time_clock: string;
  pace: string;
  date: string | null;
}

export interface TriathlonLegDto {
  distance_km: number;
  seconds: number;
  time_clock: string;
  pace_or_speed: string;
}

export interface TriathlonPbDto {
  key: string;
  label: string;
  distance_km: number;
  actual_distance_km?: number | null;
  seconds: number | null;
  time_clock: string;
  transitions_clock?: string | null;
  date: string | null;
  swim?: TriathlonLegDto | null;
  bike?: TriathlonLegDto | null;
  run?: TriathlonLegDto | null;
}

export interface VitalsDto {
  latest: TimelineRowDto | null;
  previous: TimelineRowDto | null;
  vo2_max: number | null;
  vo2_rank?: Vo2MaxRankDto | null;
  running_pbs?: RunningPbDto[];
  triathlon_pbs?: TriathlonPbDto[];
  fitness_age: number | null;
  chronological_age: number | null;
  stress_today: number | null;
  stress_yesterday: number | null;
  stress_rest_pct: number | null;
  rhr_7d_avg: number | null;
  spo2_sleep_avg: number | null;
  spo2_sleep_min: number | null;
}

export interface HrvSummaryDto {
  date: string | null;
  last_night_avg: number;
  weekly_avg: number | null;
  five_min_high: number | null;
  status: string;
  low_upper: number | null;
  balanced_low: number | null;
  balanced_upper: number | null;
  readings_count: number;
}

export interface SleepSummaryDto {
  date: string | null;
  sleep_seconds: number;
  duration_hk: string;
  score: number | null;
  qualifier: string | null;
  deep_seconds: number;
  light_seconds: number;
  rem_seconds: number;
  awake_seconds: number;
  deep_hk: string;
  light_hk: string;
  rem_hk: string;
  awake_hk: string;
  deep_pct: number;
  light_pct: number;
  rem_pct: number;
  awake_pct: number;
  awake_count: number;
  avg_stress: number | null;
  avg_hr: number | null;
  avg_spo2: number | null;
  lowest_spo2: number | null;
  avg_respiration: number | null;
  start_hm: string | null;
  end_hm: string | null;
  recommended_need_hk: string | null;
  baseline_need_hk: string | null;
  need_mins: number | null;
}

export interface BodyBatteryPointDto {
  t: string;
  v: number;
}

export interface BodyBatteryEventDto {
  type: string | null;
  impact: number | null;
}

export interface BodyBatteryDayDto {
  date: string;
  charged: number | null;
  drained: number | null;
  min: number | null;
  max: number | null;
  latest: number | null;
  points: BodyBatteryPointDto[];
  events: BodyBatteryEventDto[];
}

export interface DayPairDto<T> {
  today: T | null;
  yesterday: T | null;
}

export interface HrZoneDto {
  zone: number;
  name: string;
  bounds: string;
  seconds: number;
  duration: string;
  pct: number;
}

export interface KmSplitDto {
  km: string;
  dist_km: string;
  pace: string;
  gap: string;
  avg_hr: number | null;
  max_hr: number | null;
  cadence_spm: number | null;
  zone: number;
}

export interface ActivityDto {
  name: string;
  type: string;
  start_local: string;
  device: string;
  distance_km: number;
  duration_clock: string;
  pace: string;
  gap: string | null;
  avg_hr: number | null;
  max_hr: number | null;
  lthr: number | null;
  elev_gain_m: number | null;
  elev_loss_m: number | null;
  garmin_elev_m: number | null;
  intervals_elev_m: number | null;
  icu_load: number | null;
  garmin_load: number | null;
  trimp: number | null;
  intensity_pct: number | null;
  aerobic_te: number | null;
  anaerobic_te: number | null;
  te_label: string | null;
  avg_power: number | null;
  norm_power: number | null;
  max_power: number | null;
  calories: number | null;
  water_ml: number | null;
  cadence_spm: number | null;
  max_cadence_spm: number | null;
  moving_cadence_spm: number | null;
  gct_ms: number | null;
  gct_pct: number | null;
  stride_cm: number | null;
  vertical_osc_cm: number | null;
  vertical_ratio_pct: number | null;
  temp_min: number | null;
  temp_max: number | null;
  temp_avg: number | null;
  rpe: number | null;
  feel: number | null;
  z1_z2_pct: number | null;
  zones: HrZoneDto[];
  splits: KmSplitDto[];
}

export interface DashboardResponse {
  meta: MetaDto;
  coaching: CoachingDto;
  vitals: VitalsDto;
  timeline: TimelineRowDto[];
  hrv: DayPairDto<HrvSummaryDto>;
  sleep: DayPairDto<SleepSummaryDto>;
  body_battery: DayPairDto<BodyBatteryDayDto>;
  activity: ActivityDto | null;
}

export interface NeedsKeysPayload {
  needs_keys: true;
  code: string;
  message: string;
}

export type StorageMode = 'local' | 'session';

export interface StoredKeys {
  iv: string;
  gm: string;
  gemini: string;
  passcode: string;
  mode: StorageMode;
}

export interface ChatTurnDto {
  role: 'user' | 'assistant';
  text: string;
}

export interface CoachChatResponse {
  reply: string;
  model: string;
  key_source: 'browser_local' | 'server_env' | string;
  context_date: string | null;
}

export type PageView = 'today' | 'calendar';

export type SportKey = 'run' | 'swim' | 'trail_run' | 'bike' | 'other';

export interface SportMonthMetricDto {
  distance_km: number;
  duration_seconds: number;
  duration_compact: string;
  count: number;
  load: number;
}

export interface MonthlyTrainingRowDto {
  year: number;
  month: number;
  month_key: string;
  run_km: number;
  swim_km: number;
  trail_run_km: number;
  bike_km: number;
  other_km: number;
  total_km: number;
  total_seconds: number;
  total_duration_compact: string;
  total_load: number;
  total_elevation_m: number;
  activity_count: number;
  run: SportMonthMetricDto;
  swim: SportMonthMetricDto;
  trail_run: SportMonthMetricDto;
  bike: SportMonthMetricDto;
  other: SportMonthMetricDto;
}

export interface YearlyTrainingSummaryDto {
  year: number;
  run_km: number;
  swim_km: number;
  trail_run_km: number;
  bike_km: number;
  other_km: number;
  total_km: number;
  total_seconds: number;
  total_duration_compact: string;
  total_load: number;
  total_elevation_m: number;
  activity_count: number;
  months: MonthlyTrainingRowDto[];
}

export interface CalendarWellnessDto {
  date: string;
  sleep_seconds: number | null;
  sleep_compact: string | null;
  sleep_score: number | null;
  sleep_quality: number | null;
  weight_kg: number | null;
  rhr: number | null;
  hrv: number | null;
  steps: number | null;
  ctl: number | null;
  atl: number | null;
  tsb: number | null;
  ramp_rate: number | null;
}

export interface CalendarActivityDto {
  id: string;
  date: string;
  start_local: string;
  name: string;
  raw_type: string;
  sport: SportKey | string;
  sport_label: string;
  distance_km: number;
  duration_seconds: number;
  duration_compact: string;
  pace_or_speed: string | null;
  gap: string | null;
  avg_hr: number | null;
  max_hr: number | null;
  load: number | null;
  elev_gain_m: number | null;
  garmin_elev_m?: number | null;
  intervals_elev_m?: number | null;
  elev_source?: 'garmin' | 'intervals' | string | null;
  calories: number | null;
  rpe: number | null;
  feel: number | null;
  intensity_pct: number | null;
  hr_zone_pcts: number[];
}

export interface CalendarDayDto {
  date: string;
  day_of_month: number;
  day_of_week: number;
  in_month: boolean;
  is_today: boolean;
  wellness: CalendarWellnessDto | null;
  activities: CalendarActivityDto[];
}

export interface CalendarWeekSportTotalDto {
  sport: SportKey | string;
  sport_label: string;
  duration_seconds: number;
  duration_compact: string;
  distance_km: number;
  load: number;
  count: number;
}

export interface CalendarWeekDto {
  week_number: number;
  start_date: string;
  end_date: string;
  total_seconds: number;
  total_duration_compact: string;
  total_distance_km: number;
  total_load: number;
  total_calories: number;
  total_elevation_m: number;
  fitness_ctl: number | null;
  fatigue_atl: number | null;
  form_tsb: number | null;
  ramp_rate: number | null;
  sport_totals: CalendarWeekSportTotalDto[];
  days: CalendarDayDto[];
}

export interface CalendarMonthDto {
  year: number;
  month: number;
  grid_start: string;
  grid_end: string;
  today: string;
  weeks: CalendarWeekDto[];
}

export interface TrainingCalendarResponse {
  fetched_at_local: string;
  timezone: string;
  today: string;
  anonymous: boolean;
  from_cache: boolean;
  key_source: 'browser_local' | 'server_env' | string;
  intervals_ok: boolean;
  intervals_error: string | null;
  available_years: number[];
  years: YearlyTrainingSummaryDto[];
  calendar: CalendarMonthDto;
}
