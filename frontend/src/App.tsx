import { useCallback, useEffect, useState } from 'react';
import type {
  CalendarMonthDto,
  DashboardResponse,
  PageView,
  StorageMode,
  StoredKeys,
  YearlyTrainingSummaryDto,
} from './types/telemetry';
import {
  clearStoredKeys,
  fetchDashboardFromApi,
  fetchTrainingCalendarFromApi,
  getStoredKeys,
  saveStoredKeys,
} from './api/client';
import { Topbar } from './components/Topbar';
import { VerdictHero } from './components/VerdictHero';
import { DailyStatusSection } from './components/DailyStatusSection';
import { TrainingStatusSection } from './components/TrainingStatusSection';
import { WorkoutPanel } from './components/WorkoutPanel';
import { AdvicePanel } from './components/AdvicePanel';
import { ApiKeysModal } from './components/ApiKeysModal';
import { TrainingCalendarPage } from './components/TrainingCalendarPage';

type TabKey = 'workout' | 'advice';

export default function App() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [activeView, setActiveView] = useState<PageView>(() =>
    new URLSearchParams(window.location.search).get('view') === 'calendar' ? 'calendar' : 'today',
  );
  const [activeTab, setActiveTab] = useState<TabKey>('workout');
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

  // Training Calendar page state
  const [calendarYears, setCalendarYears] = useState<YearlyTrainingSummaryDto[]>([]);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonthDto | null>(null);
  const [selectedHistoryYear, setSelectedHistoryYear] = useState<number>(() =>
    new Date().getFullYear(),
  );
  const [calendarLoading, setCalendarLoading] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('view') === 'calendar',
  );
  const [calendarError, setCalendarError] = useState<string>('');
  const [calendarFetchedAt, setCalendarFetchedAt] = useState<string>('');
  const [calendarFromCache, setCalendarFromCache] = useState<boolean>(false);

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

  const applyCalendarResult = useCallback(
    (
      res: Awaited<ReturnType<typeof fetchTrainingCalendarFromApi>>,
      includeHistory: boolean,
    ) => {
      if (res.kind === 'needs_keys') {
        setCalendarError(res.message);
        setModalOpen(true);
        return;
      }
      if (res.kind === 'unauthorized') {
        setCalendarError(res.message);
        setModalOpen(true);
        return;
      }

      const payload = res.data;
      if (!payload.intervals_ok) {
        setCalendarError(
          `Intervals.icu 連線失敗：${payload.intervals_error || '無法載入訓練行事曆'}`,
        );
      } else {
        setCalendarError('');
      }

      setCalendarMonth(payload.calendar);
      setCalendarFetchedAt(payload.fetched_at_local);
      setCalendarFromCache(payload.from_cache);

      if (includeHistory && payload.years.length > 0) {
        setCalendarYears(payload.years);
        setAvailableYears(payload.available_years);
        setSelectedHistoryYear((prev) =>
          payload.available_years.includes(prev) ? prev : payload.available_years[0],
        );
      }
    },
    [],
  );

  const loadTrainingCalendar = useCallback(
    async (options: {
      year?: number;
      month?: number;
      includeHistory: boolean;
      refresh: boolean;
      currentAnon: boolean;
      keys: StoredKeys;
    }) => {
      setCalendarLoading(true);
      setCalendarError('');
      try {
        const res = await fetchTrainingCalendarFromApi({
          year: options.year,
          month: options.month,
          includeHistory: options.includeHistory,
          refresh: options.refresh,
          anon: options.currentAnon,
          keys: options.keys,
        });
        applyCalendarResult(res, options.includeHistory);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setCalendarError(`無法載入訓練行事曆：${msg}`);
      } finally {
        setCalendarLoading(false);
      }
    },
    [applyCalendarResult],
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

    if (activeView === 'calendar') {
      fetchTrainingCalendarFromApi({
        includeHistory: true,
        refresh: false,
        anon,
        keys: storedKeys,
      })
        .then((res) => {
          if (!cancelled) applyCalendarResult(res, true);
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : String(err);
            setCalendarError(`無法載入訓練行事曆：${msg}`);
          }
        })
        .finally(() => {
          if (!cancelled) setCalendarLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectView = (view: PageView) => {
    setActiveView(view);
    const url = new URL(window.location.href);
    if (view === 'calendar') url.searchParams.set('view', 'calendar');
    else url.searchParams.delete('view');
    window.history.replaceState({}, '', url);

    if (view === 'calendar' && !calendarMonth && !calendarLoading) {
      const todayStr = data?.meta?.window?.today;
      const initialYear = todayStr ? Number(todayStr.slice(0, 4)) : undefined;
      const initialMonth = todayStr ? Number(todayStr.slice(5, 7)) : undefined;
      void loadTrainingCalendar({
        year: initialYear,
        month: initialMonth,
        includeHistory: true,
        refresh: false,
        currentAnon: anon,
        keys: storedKeys,
      });
    }
  };

  const handleToggleAnon = () => {
    const nextAnon = !anon;
    setAnon(nextAnon);
    const url = new URL(window.location.href);
    if (nextAnon) url.searchParams.set('anon', '1');
    else url.searchParams.delete('anon');
    window.history.replaceState({}, '', url);
    void loadDashboard(false, nextAnon, storedKeys);
    if (activeView === 'calendar' || calendarMonth) {
      void loadTrainingCalendar({
        year: calendarMonth?.year,
        month: calendarMonth?.month,
        includeHistory: calendarYears.length === 0,
        refresh: false,
        currentAnon: nextAnon,
        keys: storedKeys,
      });
    }
  };

  const handleRefresh = () => {
    if (activeView === 'calendar') {
      void loadTrainingCalendar({
        year: calendarMonth?.year,
        month: calendarMonth?.month,
        includeHistory: true,
        refresh: true,
        currentAnon: anon,
        keys: storedKeys,
      });
    } else {
      void loadDashboard(true, anon, storedKeys);
    }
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
    if (activeView === 'calendar') {
      void loadTrainingCalendar({
        year: calendarMonth?.year,
        month: calendarMonth?.month,
        includeHistory: true,
        refresh: true,
        currentAnon: anon,
        keys: updated,
      });
    } else {
      setCalendarMonth(null);
      setCalendarYears([]);
    }
  };

  const handleClearKeys = () => {
    clearStoredKeys();
    const cleared = getStoredKeys();
    setStoredKeys(cleared);
    setModalOpen(false);
    void loadDashboard(true, anon, cleared);
    if (activeView === 'calendar') {
      void loadTrainingCalendar({
        year: calendarMonth?.year,
        month: calendarMonth?.month,
        includeHistory: true,
        refresh: true,
        currentAnon: anon,
        keys: cleared,
      });
    } else {
      setCalendarMonth(null);
      setCalendarYears([]);
    }
  };

  const handleChangeCalendarMonth = (year: number, month: number) => {
    void loadTrainingCalendar({
      year,
      month,
      includeHistory: calendarYears.length === 0,
      refresh: false,
      currentAnon: anon,
      keys: storedKeys,
    });
  };

  const handleCalendarGoToday = () => {
    const todayStr = calendarMonth?.today || data?.meta?.window?.today;
    const now = new Date();
    const y = todayStr ? Number(todayStr.slice(0, 4)) : now.getFullYear();
    const m = todayStr ? Number(todayStr.slice(5, 7)) : now.getMonth() + 1;
    setSelectedHistoryYear(y);
    handleChangeCalendarMonth(y, m);
  };

  const isBusy = activeView === 'calendar' ? calendarLoading : loading;
  const footerSyncTime =
    activeView === 'calendar' && calendarFetchedAt
      ? calendarFetchedAt
      : data?.meta?.fetched_at_local || '—';
  const footerSyncCacheTag =
    activeView === 'calendar' && calendarFetchedAt
      ? calendarFromCache
        ? '（快取）'
        : '（即時直連）'
      : data?.meta
        ? data.meta.from_cache
          ? '（快取）'
          : '（即時直連）'
        : '';

  return (
    <div className={`app-shell ${activeView === 'calendar' ? 'app-shell-wide' : ''}`}>
      <Topbar
        meta={data?.meta || null}
        statusMessage={statusMessage}
        storedKeys={storedKeys}
        anon={anon}
        theme={theme}
        loading={isBusy}
        activeView={activeView}
        onSelectView={handleSelectView}
        onOpenKeys={() => setModalOpen(true)}
        onToggleAnon={handleToggleAnon}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onRefresh={handleRefresh}
      />

      {activeView === 'today' ? (
        <>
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
        </>
      ) : (
        <main>
          <TrainingCalendarPage
            years={calendarYears}
            availableYears={availableYears}
            calendar={calendarMonth}
            selectedHistoryYear={selectedHistoryYear}
            loading={calendarLoading}
            error={calendarError}
            onSelectHistoryYear={setSelectedHistoryYear}
            onChangeMonth={handleChangeCalendarMonth}
            onGoToday={handleCalendarGoToday}
          />
        </main>
      )}

      <footer className="footer">
        <span>
          嚴格只讀 RESTful 架構（Spring Boot 3 + React TypeScript）· API Key 只存於你個人瀏覽器本機 ·
          絕不修改任何活動、計劃或帳戶設定
        </span>
        <span id="footer-sync" className="tabular">
          API 讀取時間：{footerSyncTime}
          {footerSyncCacheTag}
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
