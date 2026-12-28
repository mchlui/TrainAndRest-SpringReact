import { useState } from 'react';
import type { CoachingDto, DashboardResponse, StoredKeys } from '../types/telemetry';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { AnimatedNumber } from './AnimatedNumber';
import { CoachChatBox } from './CoachChatBox';
import { RevealOnShow } from './RevealOnShow';
import { Vo2MaxGaugeCard } from './Vo2MaxGaugeCard';

interface VerdictHeroProps {
  coaching: CoachingDto | null;
  data: DashboardResponse | null;
  anon: boolean;
  storedKeys: StoredKeys;
  onOpenKeys: () => void;
}

function ReadinessGaugePill({ coaching }: { coaching: CoachingDto }) {
  const score = coaching.readiness_score ?? 70;
  const animatedScore = useAnimatedNumber(score, { duration: 1200 });
  const displayScore = Math.round(animatedScore);
  const level = coaching.readiness_level || (
    score >= 95 ? 'PRIME' : score >= 75 ? 'HIGH' : score >= 50 ? 'MODERATE' : score >= 25 ? 'LOW' : 'POOR'
  );
  const levelLabelMap: Record<string, string> = {
    PRIME: '極佳',
    HIGH: '高',
    MODERATE: '中等',
    LOW: '偏低',
    POOR: '差',
  };
  const levelLabel = levelLabelMap[level] || '準備度';
  const sourceLabel =
    coaching.readiness_source === 'garmin_native' ? 'Garmin 原生' : 'Garmin 6因子模型';
  const circ = 2 * Math.PI * 29;
  const offset = circ * (1 - Math.max(0, Math.min(100, animatedScore)) / 100);
  const strokeColor =
    level === 'PRIME'
      ? 'var(--accent-blue)'
      : level === 'HIGH'
        ? 'var(--status-good)'
        : level === 'MODERATE'
          ? 'var(--status-warn)'
          : 'var(--status-bad)';

  return (
    <div
      className="vo2-gauge-pill readiness-pill gauge-luminous"
      id="readiness-ring"
      title={
        coaching.readiness_source === 'garmin_native'
          ? 'Garmin Connect 原生 Training Readiness 評分（1–100）'
          : '依 Garmin Training Readiness 6 因子模型估算（昨晚睡眠、HRV 狀態、短期負荷 ACWR、睡眠歷史、3 日壓力歷史、恢復電量）'
      }
    >
      <svg
        width="72"
        height="72"
        viewBox="0 0 72 72"
        className="vo2-gauge-svg"
        aria-label={`訓練準備度 ${score} 分（${levelLabel}）`}
      >
        <defs>
          <filter
            id="readiness-glow"
            filterUnits="userSpaceOnUse"
            x="-10"
            y="-10"
            width="92"
            height="92"
          >
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle
          cx="36"
          cy="36"
          r="29"
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="7"
        />
        <circle
          cx="36"
          cy="36"
          r="29"
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ.toFixed(1)}
          strokeDashoffset={offset.toFixed(1)}
          transform="rotate(-90 36 36)"
          filter="url(#readiness-glow)"
        />
        <text
          x="36"
          y="35"
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="18"
          fontWeight="700"
          className="tabular"
        >
          {displayScore}
        </text>
        <text x="36" y="49" textAnchor="middle" fill={strokeColor} fontSize="10.5" fontWeight="700">
          {levelLabel}
        </text>
      </svg>
      <div className="vo2-gauge-copy">
        <div className="verdict-metric-label">訓練準備度 Readiness</div>
        <div className="vo2-rank-main tabular" style={{ color: strokeColor }}>
          {levelLabel} · {displayScore} / 100
        </div>
        <div className="verdict-metric-note">{sourceLabel}</div>
      </div>
    </div>
  );
}

export function VerdictHero({ coaching, data, anon, storedKeys, onOpenKeys }: VerdictHeroProps) {
  const [tipsExpanded, setTipsExpanded] = useState<boolean>(true);
  const [pbMode, setPbMode] = useState<'run' | 'tri'>('run');

  const v = data?.vitals;
  const ageLine =
    !anon && v?.chronological_age && v?.fitness_age
      ? `比實際 ${v.chronological_age} 歲年輕 ${(v.chronological_age - v.fitness_age).toFixed(1)} 歲`
      : 'Garmin 體能評估';

  const hasTips = Boolean(
    coaching &&
      ((coaching.training_tips && coaching.training_tips.length > 0) ||
        (coaching.recovery_tips && coaching.recovery_tips.length > 0) ||
        (coaching.technique_tips && coaching.technique_tips.length > 0)),
  );

  return (
    <section className="verdict-card verdict-stack" aria-label="廣東話教練建議及綜合評估">
      <div className="verdict-copy">
        <div className="verdict-header-bar">
          <div className="badge-row" id="verdict-badges" style={{ marginBottom: 0 }}>
            <span className="section-eyebrow">廣東話教練建議</span>
            {(coaching?.badges || []).map((b, idx) => (
              <span key={idx} className={`tone-badge tone-${b.tone || 'good'}`}>
                {b.text}
              </span>
            ))}
          </div>
          {hasTips && (
            <button
              type="button"
              className="btn btn-compact"
              id="btn-toggle-coaching"
              aria-expanded={tipsExpanded}
              onClick={() => setTipsExpanded((prev) => !prev)}
            >
              {tipsExpanded ? '收起詳細建議' : '展開詳細建議'}
            </button>
          )}
        </div>

        <p className="verdict-text" id="verdict-headline">
          {coaching?.headline ||
            '準備就緒：請確認 Spring Boot 後端已啟動，並喺右上角「API Key 設定」輸入你嘅只讀 Key。'}
        </p>

        {(v || coaching) && (
          <RevealOnShow threshold={0.05} rootMargin="0px">
            <div className="verdict-fitness-strip" id="verdict-fitness-strip">
              {v && (
                <div className="verdict-metric-pill verdict-age-pill gauge-luminous">
                  <div className="verdict-metric-label">體能年齡（Garmin）</div>
                  <strong className="verdict-metric-val tabular">
                    {v.fitness_age ? (
                      <AnimatedNumber value={v.fitness_age} decimals={1} duration={1050} suffix=" 歲" />
                    ) : (
                      '—'
                    )}
                  </strong>
                  <span className="verdict-metric-note">{ageLine}</span>
                </div>
              )}

              {v && <Vo2MaxGaugeCard vo2Max={v.vo2_max} rank={v.vo2_rank} />}

              {coaching && <ReadinessGaugePill coaching={coaching} />}
            </div>
          </RevealOnShow>
        )}

        {(v?.running_pbs?.length || v?.triathlon_pbs?.length) ? (
          <div className="verdict-pb-block" id="verdict-pb-strip" aria-label="個人最佳紀錄 PB">
            <div className="verdict-pb-toolbar">
              <span className="verdict-metric-label">
                {pbMode === 'run' ? '個人最佳紀錄（跑步 PB）' : '個人最佳紀錄（三項鐵人 70.3 PB）'}
              </span>
              <div className="segmented segmented-compact" role="group" aria-label="切換跑步或三鐵 PB">
                <button
                  type="button"
                  className="seg-btn seg-btn-compact"
                  id="seg-pb-run"
                  data-active={pbMode === 'run'}
                  onClick={() => setPbMode('run')}
                >
                  跑步 PB
                </button>
                <button
                  type="button"
                  className="seg-btn seg-btn-compact"
                  id="seg-pb-tri"
                  data-active={pbMode === 'tri'}
                  onClick={() => setPbMode('tri')}
                >
                  三鐵 PB
                </button>
              </div>
            </div>

            {pbMode === 'run' ? (
              <div className="verdict-pb-strip">
                {(v?.running_pbs || []).map((pb) => (
                  <div key={pb.key} className="verdict-pb-card">
                    <div className="verdict-pb-head">
                      <span className="verdict-metric-label">{pb.label}</span>
                      <span className="verdict-pb-dist tabular">{pb.distance_km} km</span>
                    </div>
                    <div className="verdict-pb-main tabular">
                      <strong>{pb.time_clock}</strong>
                      {pb.seconds ? <span className="verdict-pb-pace">{pb.pace}/km</span> : null}
                    </div>
                    <div className="verdict-metric-note tabular">
                      {pb.seconds
                        ? pb.date
                          ? `達成日期 ${pb.date}${
                              pb.actual_distance_km
                                ? ` · 全程 ${pb.actual_distance_km} km`
                                : ' · Intervals.icu'
                            }`
                          : 'Intervals.icu 最佳紀錄'
                        : '未有該距離紀錄'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="verdict-tri-strip">
                {(v?.triathlon_pbs || []).map((tpb) => (
                  <div key={tpb.key} className="verdict-tri-card">
                    <div className="verdict-tri-summary">
                      <div className="verdict-pb-head">
                        <span className="verdict-metric-label">{tpb.label}</span>
                        <span className="verdict-pb-dist tabular">
                          {tpb.actual_distance_km ? `${tpb.actual_distance_km} km` : `${tpb.distance_km} km`}
                        </span>
                      </div>
                      <div className="verdict-pb-main tabular">
                        <strong>{tpb.time_clock}</strong>
                        {tpb.transitions_clock ? (
                          <span className="verdict-pb-pace">含換項 {tpb.transitions_clock}</span>
                        ) : null}
                      </div>
                      <div className="verdict-metric-note tabular">
                        {tpb.seconds
                          ? `達成日期 ${tpb.date || '—'} · 游＋踩＋跑總完賽時間`
                          : '未於 Intervals.icu 偵測到 70.3 三項連續紀錄'}
                      </div>
                    </div>

                    {tpb.swim && tpb.bike && tpb.run && (
                      <div className="verdict-tri-legs tabular">
                        <div className="tri-leg-tile">
                          <span className="verdict-metric-label">游泳 {tpb.swim.distance_km} km</span>
                          <strong>{tpb.swim.time_clock}</strong>
                          <span className="verdict-metric-note">{tpb.swim.pace_or_speed}</span>
                        </div>
                        <div className="tri-leg-tile">
                          <span className="verdict-metric-label">單車 {tpb.bike.distance_km} km</span>
                          <strong>{tpb.bike.time_clock}</strong>
                          <span className="verdict-metric-note">{tpb.bike.pace_or_speed}</span>
                        </div>
                        <div className="tri-leg-tile">
                          <span className="verdict-metric-label">跑步 {tpb.run.distance_km} km</span>
                          <strong>{tpb.run.time_clock}</strong>
                          <span className="verdict-metric-note">{tpb.run.pace_or_speed}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {hasTips && tipsExpanded && coaching && (
        <div className="verdict-advice-grid" id="advice-cards-grid">
          <article className="advice-subcard">
            <div className="advice-subcard-head">
              <span className="tone-badge tone-good">今日訓練策略</span>
              <h3>負荷同強度安排</h3>
            </div>
            <ul className="advice-list">
              {(coaching.training_tips || []).map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </article>

          <article className="advice-subcard">
            <div className="advice-subcard-head">
              <span className="tone-badge tone-warn">休息同睡眠重點</span>
              <h3>針對性回血建議</h3>
            </div>
            <ul className="advice-list">
              {(coaching.recovery_tips || []).map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </article>

          <article className="advice-subcard">
            <div className="advice-subcard-head">
              <span className="tone-badge tone-good">表現同技術觀察</span>
              <h3>補水・跑姿・長期趨勢</h3>
            </div>
            <ul className="advice-list">
              {(coaching.technique_tips || []).map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </article>
        </div>
      )}

      <CoachChatBox
        data={data}
        anon={anon}
        storedKeys={storedKeys}
        onOpenKeys={onOpenKeys}
      />
    </section>
  );
}
