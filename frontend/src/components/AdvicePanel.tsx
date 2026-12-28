import { useState } from 'react';
import type { StoredKeys } from '../types/telemetry';
import { fetchRestEndpointPreview } from '../api/client';

interface AdvicePanelProps {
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
  { label: 'GET /api/v1/training/calendar', path: '/api/v1/training/calendar' },
];

export function AdvicePanel({ anon, storedKeys }: AdvicePanelProps) {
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
      <article className="card" id="rest-explorer-card">
        <div className="section-head">
          <div>
            <h2>Spring Boot RESTful 資源端點即時測試</h2>
            <p>點擊任一細粒度 REST 端點即可預覽即時 JSON 回應（廣東話教練建議已移至頁面頂部常駐顯示）</p>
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
