import type { MetaDto, PageView, StoredKeys } from '../types/telemetry';
import { API_BASE_URL } from '../api/client';

interface TopbarProps {
  meta: MetaDto | null;
  statusMessage: string;
  storedKeys: StoredKeys;
  anon: boolean;
  theme: 'dark' | 'light';
  loading: boolean;
  activeView: PageView;
  onSelectView: (view: PageView) => void;
  onOpenKeys: () => void;
  onToggleAnon: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
}

export function Topbar({
  meta,
  statusMessage,
  storedKeys,
  anon,
  theme,
  loading,
  activeView,
  onSelectView,
  onOpenKeys,
  onToggleAnon,
  onToggleTheme,
  onRefresh,
}: TopbarProps) {
  const hasAnyKey = Boolean(storedKeys.iv || storedKeys.gm || storedKeys.gemini);
  const keyTag = storedKeys.mode === 'session' ? '本分頁' : '本機';
  const ivOk = meta?.sources?.intervals?.ok;
  const gmOk = meta?.sources?.garmin?.ok;

  const displayAthlete = anon
    ? '運動員（匿名分享）'
    : meta?.athlete_name || 'Athlete';

  const keySourceLabel =
    meta?.key_source === 'browser_local' ? '本機瀏覽器 BYOK' : '伺服器環境變數 Key';

  return (
    <header className="topbar">
      <div className="title-group">
        <h1>
          <span>訓練同恢復狀況儀表板</span>
          <span className="readonly-tag">Spring Boot REST · 嚴格只讀</span>
        </h1>
        {meta ? (
          <p className="meta-subtitle" id="header-meta">
            運動員：<strong>{displayAthlete}</strong> · 裝置：
            <strong>{meta.device || 'Garmin'}</strong> · 時區：{meta.timezone} · 窗口：
            {meta.window?.yesterday} 至 {meta.window?.today} · 憑證：
            <strong>{keySourceLabel}</strong>
          </p>
        ) : (
          <p className="meta-subtitle" id="header-meta">
            {statusMessage}
          </p>
        )}
      </div>

      <div className="toolbar">
        <span className="source-chip" id="chip-intervals">
          <span className={`dot ${meta ? (ivOk ? 'ok' : 'err') : ''}`} id="dot-intervals" />
          <span>Intervals.icu</span>
        </span>
        <span className="source-chip" id="chip-garmin">
          <span className={`dot ${meta ? (gmOk ? 'ok' : 'err') : ''}`} id="dot-garmin" />
          <span>Garmin API</span>
        </span>
        <a
          href={`${API_BASE_URL}/swagger-ui.html`}
          target="_blank"
          rel="noreferrer"
          className="btn"
          id="btn-swagger"
          title="打開 Spring Boot OpenAPI 3 / Swagger UI 文件介面"
        >
          Swagger API
        </a>
        <button
          type="button"
          className={`btn ${hasAnyKey ? 'key-badge-active' : ''}`}
          id="btn-keys"
          onClick={onOpenKeys}
        >
          {hasAnyKey ? `API Key（已存${keyTag}）` : 'API Key 設定'}
        </button>
        <button
          type="button"
          className="btn"
          id="btn-anon"
          aria-pressed={anon}
          onClick={onToggleAnon}
        >
          {anon ? '匿名分享：開' : '匿名分享：關'}
        </button>
        <button type="button" className="btn" id="btn-theme" onClick={onToggleTheme}>
          {theme === 'dark' ? '淺色主題' : '深色主題'}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          id="btn-refresh"
          disabled={loading}
          onClick={onRefresh}
        >
          {loading ? '拉取最新 API…' : '即時刷新 API'}
        </button>
        <div className="view-switch-group" role="tablist" aria-label="主頁面切換">
          <button
            type="button"
            role="tab"
            id="btn-view-today"
            aria-selected={activeView === 'today'}
            className={`btn view-switch-btn ${activeView === 'today' ? 'is-active' : ''}`}
            onClick={() => onSelectView('today')}
          >
            Today
          </button>
          <button
            type="button"
            role="tab"
            id="btn-view-calendar"
            aria-selected={activeView === 'calendar'}
            className={`btn view-switch-btn ${activeView === 'calendar' ? 'is-active' : ''}`}
            onClick={() => onSelectView('calendar')}
          >
            訓練行事曆
          </button>
        </div>
      </div>
    </header>
  );
}
