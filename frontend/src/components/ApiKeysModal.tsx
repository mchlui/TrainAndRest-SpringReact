import { useEffect, useState } from 'react';
import type { StorageMode, StoredKeys } from '../types/telemetry';

interface ApiKeysModalProps {
  initialKeys: StoredKeys;
  onClose: () => void;
  onSave: (iv: string, gm: string, gemini: string, passcode: string, mode: StorageMode) => void;
  onClear: () => void;
}

export function ApiKeysModal({
  initialKeys,
  onClose,
  onSave,
  onClear,
}: ApiKeysModalProps) {
  const [iv, setIv] = useState(initialKeys.iv);
  const [gm, setGm] = useState(initialKeys.gm);
  const [gemini, setGemini] = useState(initialKeys.gemini);
  const [passcode, setPasscode] = useState(initialKeys.passcode);
  const [mode, setMode] = useState<StorageMode>(initialKeys.mode);
  const [showIv, setShowIv] = useState(false);
  const [showGm, setShowGm] = useState(false);
  const [showGemini, setShowGemini] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      id="keys-modal"
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keys-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-head">
          <div>
            <h2 id="keys-modal-title">個人 API Key 本機設定（只讀 BYOK）</h2>
            <p>
              你輸入嘅 Key 只會儲存在<strong>你自己部機嘅瀏覽器</strong>，並透過 HTTPS Request Header
              傳予 Spring Boot 後端即時拉取上游 API（後端絕不寫檔、絕不快取他人資料）。
            </p>
          </div>
          <button type="button" className="btn" id="btn-close-modal" onClick={onClose} aria-label="關閉">
            ✕
          </button>
        </div>

        <form
          id="keys-form"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(iv, gm, gemini, passcode, mode);
          }}
        >
          <div className="form-field">
            <label htmlFor="input-intervals-key">
              <span>Intervals.icu Personal API Key</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>X-Intervals-Api-Key</span>
            </label>
            <div className="input-row">
              <input
                type={showIv ? 'text' : 'password'}
                id="input-intervals-key"
                className="text-input"
                placeholder="貼上 Intervals.icu Developer Settings API Key"
                value={iv}
                onChange={(e) => setIv(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                id="btn-toggle-iv-vis"
                onClick={() => setShowIv((v) => !v)}
              >
                {showIv ? '隱藏' : '顯示'}
              </button>
            </div>
            <div className="form-hint">
              位置：登入 Intervals.icu → <strong>Settings → Developer Settings → API Key</strong>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="input-garmin-key">
              <span>Garmin Connect Personal API Key</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>X-Garmin-Api-Key</span>
            </label>
            <div className="input-row">
              <input
                type={showGm ? 'text' : 'password'}
                id="input-garmin-key"
                className="text-input"
                placeholder="貼上 Garmin Connect Personal API Token"
                value={gm}
                onChange={(e) => setGm(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                id="btn-toggle-gm-vis"
                onClick={() => setShowGm((v) => !v)}
              >
                {showGm ? '隱藏' : '顯示'}
              </button>
            </div>
            <div className="form-hint">
              位置：登入 Garmin Connect 網頁版 →{' '}
              <strong>Settings → Account → Personal API Token → Create Key</strong>（由 Spring Boot
              後端安全轉發，完美解決瀏覽器 CORS 限制！）
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="input-gemini-key">
              <span>Google Gemini API Key（AI 教練對話問答）</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>X-Gemini-Api-Key</span>
            </label>
            <div className="input-row">
              <input
                type={showGemini ? 'text' : 'password'}
                id="input-gemini-key"
                className="text-input"
                placeholder="貼上 Google AI Studio Gemini API Key (AIza...)"
                value={gemini}
                onChange={(e) => setGemini(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                id="btn-toggle-gemini-vis"
                onClick={() => setShowGemini((v) => !v)}
              >
                {showGemini ? '隱藏' : '顯示'}
              </button>
            </div>
            <div className="form-hint">
              位置：前往 <strong>Google AI Studio (aistudio.google.com) → Get API key</strong>
              （選填；或於後端環境變數設定 <code>GEMINI_API_KEY</code>）
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="input-passcode">
              <span>伺服器通行碼（可選，僅讀取伺服器預設 Key 時需要）</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>X-Access-Token</span>
            </label>
            <input
              type="password"
              id="input-passcode"
              className="text-input"
              placeholder="若伺服器設定咗 DASHBOARD_ACCESS_TOKEN 可在此填入"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="select-storage-mode">
              <span>本機儲存方式</span>
            </label>
            <select
              id="select-storage-mode"
              className="select-input"
              value={mode}
              onChange={(e) => setMode(e.target.value as StorageMode)}
            >
              <option value="local">
                記住喺呢部裝置嘅瀏覽器（localStorage — 下次開網頁免重入）
              </option>
              <option value="session">
                只限今次分頁（sessionStorage — 閂分頁即自動清除，適合公用電腦）
              </option>
            </select>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-danger" id="btn-clear-keys" onClick={onClear}>
              清除本機 Key
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" id="btn-cancel-modal" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="btn btn-primary" id="btn-save-keys">
                儲存並即時拉取數據
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
