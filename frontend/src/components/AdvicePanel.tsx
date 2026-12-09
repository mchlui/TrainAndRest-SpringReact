import { useState } from 'react';
import type { CoachingDto, StoredKeys } from '../types/telemetry';
import { fetchRestEndpointPreview } from '../api/client';

interface AdvicePanelProps {
  coaching: CoachingDto | null;
  anon: boolean;
  storedKeys: StoredKeys;
}

const REST_ENDPOINTS = [
  { label: 'GET /api/v1/health', path: '/api/v1/health' },
  { label: 'GET /api/v1/load/trends', path: '/api/v1/load/trends' },
  { label: 'GET /api/v1/activities/latest', path: '/api/v1/activities/latest' },
  { label: 'GET /api/v1/recovery', path: '/api/v1/recovery' },
  { label: 'GET /api/v1/recovery/sleep', path: '/api/v1/recovery/sleep' },
  { label: 'GET /api/v1/recovery/hrv', path: '/api/v1/recovery/hrv' },
  { label: 'GET /api/v1/recovery/body-battery', path: '/api/v1/recovery/body-battery' },
  { label: 'GET /api/v1/coaching/advice', path: '/api/v1/coaching/advice' },
];

export function AdvicePanel({ coaching, anon, storedKeys }: AdvicePanelProps) {
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>('');
  const [previewJson, setPreviewJson] = useState<string>('');
  const [loadingEp, setLoadingEp] = useState<boolean>(false);

  const handleTestEndpoint = async (path: string) => {
    setSelectedEndpoint(path);
    setLoadingEp(true);
    try {
      const res = await fetchRestEndpointPreview(path, anon, storedKeys);
      setPreviewJson(JSON.stringify(res, null, 2));
    } catch (err) {
      setPreviewJson(JSON.stringify({ error: String(err) }, null, 2));
    } finally {
      setLoadingEp(false);
    }
  };

  return (
    <section id="panel-advice" className="tab-panel" role="tabpanel">
      <div className="advice-grid" id="advice-cards-grid">
        <article className="card">
          <span className="tone-badge tone-good">今日訓練策略</span>
          <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>負荷同強度安排</h3>
          <ul className="advice-list">
            {(coaching?.training_tips || []).map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </article>

        <article className="card">
          <span className="tone-badge tone-warn">休息同睡眠重點</span>
          <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>針對性回血建議</h3>
          <ul className="advice-list">
            {(coaching?.recovery_tips || []).map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </article>

        <article className="card">
          <span className="tone-badge tone-good">表現同技術觀察</span>
          <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>補水・跑姿・長期趨勢</h3>
          <ul className="advice-list">
            {(coaching?.technique_tips || []).map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </article>
      </div>

      <article className="card" id="rest-explorer-card">
        <div className="section-head">
          <div>
            <h2>Spring Boot RESTful 資源端點即時測試</h2>
            <p>點擊任一細粒度 REST 端點即可預覽即時 JSON 回應（方便你喺 IDE 開發或串接新功能）</p>
          </div>
        </div>
        <div className="endpoint-bar">
          {REST_ENDPOINTS.map((ep) => (
            <button
              key={ep.path}
              type="button"
              className={`btn tabular ${selectedEndpoint === ep.path ? 'key-badge-active' : ''}`}
              disabled={loadingEp}
              onClick={() => handleTestEndpoint(ep.path)}
            >
              {ep.label}
            </button>
          ))}
        </div>
        {selectedEndpoint && (
          <pre className="json-preview tabular">
            {loadingEp ? `正在呼叫 ${selectedEndpoint} ...` : previewJson}
          </pre>
        )}
      </article>
    </section>
  );
}
