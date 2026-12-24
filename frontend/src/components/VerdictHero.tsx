import { useState } from 'react';
import type { CoachingDto, DashboardResponse, StoredKeys } from '../types/telemetry';
import { CoachChatBox } from './CoachChatBox';

interface VerdictHeroProps {
  coaching: CoachingDto | null;
  data: DashboardResponse | null;
  anon: boolean;
  storedKeys: StoredKeys;
  onOpenKeys: () => void;
}

export function VerdictHero({ coaching, data, anon, storedKeys, onOpenKeys }: VerdictHeroProps) {
  const [tipsExpanded, setTipsExpanded] = useState<boolean>(true);

  const score = coaching?.readiness_score ?? 70;
  const circ = 2 * Math.PI * 35;
  const offset = circ * (1 - score / 100);
  const strokeColor =
    score >= 72
      ? 'var(--status-good)'
      : score >= 55
        ? 'var(--status-warn)'
        : 'var(--status-bad)';

  const hasTips = Boolean(
    coaching &&
      ((coaching.training_tips && coaching.training_tips.length > 0) ||
        (coaching.recovery_tips && coaching.recovery_tips.length > 0) ||
        (coaching.technique_tips && coaching.technique_tips.length > 0)),
  );

  return (
    <section className="verdict-card verdict-stack" aria-label="廣東話教練建議及綜合評估">
      <div className="verdict-top-row">
        <div className="verdict-copy">
          <div className="badge-row" id="verdict-badges">
            <span className="section-eyebrow">廣東話教練建議</span>
            {(coaching?.badges || []).map((b, idx) => (
              <span key={idx} className={`tone-badge tone-${b.tone || 'good'}`}>
                {b.text}
              </span>
            ))}
          </div>
          <p className="verdict-text" id="verdict-headline">
            {coaching?.headline ||
              '準備就緒：請確認 Spring Boot 後端已啟動，並喺右上角「API Key 設定」輸入你嘅只讀 Key。'}
          </p>
        </div>

        {coaching && (
          <div className="verdict-side-actions">
            <div className="readiness-gauge" id="readiness-ring">
              <svg width="88" height="88" viewBox="0 0 88 88" aria-label={`準備度 ${score} 分`}>
                <circle
                  cx="44"
                  cy="44"
                  r="35"
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="8"
                />
                <circle
                  cx="44"
                  cy="44"
                  r="35"
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circ.toFixed(1)}
                  strokeDashoffset={offset.toFixed(1)}
                  transform="rotate(-90 44 44)"
                />
                <text
                  x="44"
                  y="42"
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="20"
                  fontWeight="700"
                  className="tabular"
                >
                  {score}
                </text>
                <text x="44" y="58" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
                  準備度
                </text>
              </svg>
            </div>
            {hasTips && (
              <button
                type="button"
                className="btn btn-compact"
                id="btn-toggle-coaching"
                aria-expanded={tipsExpanded}
                onClick={() => setTipsExpanded((v) => !v)}
              >
                {tipsExpanded ? '收起詳細建議' : '展開詳細建議'}
              </button>
            )}
          </div>
        )}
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
