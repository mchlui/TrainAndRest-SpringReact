import { useCallback, useEffect, useState } from 'react';
import type { DashboardResponse, StorageMode, StoredKeys } from './types/telemetry';
import {
  clearStoredKeys,
  fetchDashboardFromApi,
  getStoredKeys,
  saveStoredKeys,
} from './api/client';
import { Topbar } from './components/Topbar';
import { VerdictHero } from './components/VerdictHero';
import { DailyStatusSection } from './components/DailyStatusSection';
import { TrainingStatusSection } from './components/TrainingStatusSection';
import { OverviewPanel } from './components/OverviewPanel';
import { WorkoutPanel } from './components/WorkoutPanel';
import { AdvicePanel } from './components/AdvicePanel';
import { ApiKeysModal } from './components/ApiKeysModal';

type TabKey = 'overview' | 'workout' | 'advice';

export default function App() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [anon, setAnon] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('anon') === '1',
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('ig_dash_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [storedKeys, setStoredKeys] = useState<StoredKeys>(() => getStoredKeys());
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string>(
    '正在連接 Spring Boot REST API (/api/v1/dashboard)…',
  );
  const [bannerError, setBannerError] = useState<string>('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ig_dash_theme', theme);
  }, [theme]);

  const applyDashboardResult = useCallback(
    (res: Awaited<ReturnType<typeof fetchDashboardFromApi>>) => {
      if (res.kind === 'needs_keys') {
        setStatusMessage(res.message);
        setModalOpen(true);
        return;
      }

      if (res.kind === 'unauthorized') {
        setBannerError(res.message);
        setModalOpen(true);
        return;
      }

      const payload = res.data;
      setData(payload);

      const ivOk = payload.meta?.sources?.intervals?.ok;
      const gmOk = payload.meta?.sources?.garmin?.ok;
      if (!ivOk || !gmOk) {
        const errs: string[] = [];
        if (!ivOk) {
          errs.push(`Intervals.icu: ${payload.meta?.sources?.intervals?.error || '未連線'}`);
        }
        if (!gmOk) {
          errs.push(`Garmin API: ${payload.meta?.sources?.garmin?.error || '未連線'}`);
        }
        setBannerError(`提示：${errs.join('；')}`);
      } else {
        setBannerError('');
      }
    },
    [],
  );

  const loadDashboard = useCallback(
    async (refresh: boolean, currentAnon: boolean, keys: StoredKeys) => {
      setLoading(true);
      setBannerError('');
      try {
        const res = await fetchDashboardFromApi({
          refresh,
          anon: currentAnon,
          keys,
        });
        applyDashboardResult(res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setBannerError(`無法連接 Spring Boot REST API：${msg}`);
        setStatusMessage('請確認 Spring Boot 後端已於 Port 8080 啟動。');
      } finally {
        setLoading(false);
      }
    },
    [applyDashboardResult],
  );

  useEffect(() => {
    let cancelled = false;
    fetchDashboardFromApi({ refresh: false, anon, keys: storedKeys })
      .then((res) => {
        if (!cancelled) applyDashboardResult(res);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setBannerError(`無法連接 Spring Boot REST API：${msg}`);
          setStatusMessage('請確認 Spring Boot 後端已於 Port 8080 啟動。');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleAnon = () => {
    const nextAnon = !anon;
    setAnon(nextAnon);
    const url = new URL(window.location.href);
    if (nextAnon) url.searchParams.set('anon', '1');
    else url.searchParams.delete('anon');
    window.history.replaceState({}, '', url);
    void loadDashboard(false, nextAnon, storedKeys);
  };

  const handleSaveKeys = (
    iv: string,
    gm: string,
    gemini: string,
    passcode: string,
    mode: StorageMode,
  ) => {
    saveStoredKeys(iv, gm, gemini, passcode, mode);
    const updated = getStoredKeys();
    setStoredKeys(updated);
    setModalOpen(false);
    void loadDashboard(true, anon, updated);
  };

  const handleClearKeys = () => {
    clearStoredKeys();
    const cleared = getStoredKeys();
    setStoredKeys(cleared);
    setModalOpen(false);
    void loadDashboard(true, anon, cleared);
  };

  return (
    <div className="app-shell">
      <Topbar
        meta={data?.meta || null}
        statusMessage={statusMessage}
        storedKeys={storedKeys}
        anon={anon}
        theme={theme}
        loading={loading}
        onOpenKeys={() => setModalOpen(true)}
        onToggleAnon={handleToggleAnon}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onRefresh={() => void loadDashboard(true, anon, storedKeys)}
      />

      {bannerError && (
        <div id="error-banner" className="status-banner" role="status">
          {bannerError}
        </div>
      )}

      <VerdictHero
        coaching={data?.coaching || null}
        data={data}
        anon={anon}
        storedKeys={storedKeys}
        onOpenKeys={() => setModalOpen(true)}
      />
      <DailyStatusSection data={data} />
      <TrainingStatusSection data={data} />

      <nav className="tab-strip" role="tablist" aria-label="儀表板分頁">
        <button
          type="button"
          role="tab"
          className="tab-btn"
          id="tab-overview"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
        >
          健康指標總覽
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          id="tab-workout"
          aria-selected={activeTab === 'workout'}
          onClick={() => setActiveTab('workout')}
        >
          {data?.activity
            ? `最新訓練拆解（${data.activity.distance_km} km）`
            : '最新訓練拆解'}
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          id="tab-advice"
          aria-selected={activeTab === 'advice'}
          onClick={() => setActiveTab('advice')}
        >
          REST API 即時測試
        </button>
      </nav>

      <main>
        {activeTab === 'overview' && <OverviewPanel data={data} anon={anon} />}
        {activeTab === 'workout' && (
          <WorkoutPanel activity={data?.activity || null} anon={anon} />
        )}
        {activeTab === 'advice' && (
          <AdvicePanel
            anon={anon}
            storedKeys={storedKeys}
          />
        )}
      </main>

      <footer className="footer">
        <span>
          嚴格只讀 RESTful 架構（Spring Boot 3 + React TypeScript）· API Key 只存於你個人瀏覽器本機 ·
          絕不修改任何活動、計劃或帳戶設定
        </span>
        <span id="footer-sync" className="tabular">
          API 讀取時間：{data?.meta?.fetched_at_local || '—'}
          {data?.meta ? (data.meta.from_cache ? '（快取）' : '（即時直連）') : ''}
        </span>
      </footer>

      {modalOpen && (
        <ApiKeysModal
          initialKeys={storedKeys}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveKeys}
          onClear={handleClearKeys}
        />
      )}
    </div>
  );
}
