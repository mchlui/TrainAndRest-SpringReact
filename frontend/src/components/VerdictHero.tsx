import type { CoachingDto } from '../types/telemetry';

interface VerdictHeroProps {
  coaching: CoachingDto | null;
}

export function VerdictHero({ coaching }: VerdictHeroProps) {
  const score = coaching?.readiness_score ?? 70;
  const circ = 2 * Math.PI * 35;
  const offset = circ * (1 - score / 100);
  const strokeColor =
    score >= 72
      ? 'var(--status-good)'
      : score >= 55
        ? 'var(--status-warn)'
        : 'var(--status-bad)';

  return (
    <section className="verdict-card" aria-label="綜合評估">
      <div className="verdict-copy">
        <div className="badge-row" id="verdict-badges">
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
      )}
    </section>
  );
}
