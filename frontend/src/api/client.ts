import type {
  ChatTurnDto,
  CoachChatResponse,
  DashboardResponse,
  NeedsKeysPayload,
  StorageMode,
  StoredKeys,
  TrainingCalendarResponse,
} from '../types/telemetry';

const STORAGE_KEYS = {
  iv: 'ig_byok_intervals_key',
  gm: 'ig_byok_garmin_key',
  gemini: 'ig_byok_gemini_key',
  passcode: 'ig_server_access_token',
  mode: 'ig_byok_storage_mode',
} as const;

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function getStoredKeys(): StoredKeys {
  const sessIv = sessionStorage.getItem(STORAGE_KEYS.iv) || '';
  const sessGm = sessionStorage.getItem(STORAGE_KEYS.gm) || '';
  const sessGemini = sessionStorage.getItem(STORAGE_KEYS.gemini) || '';
  const sessPw = sessionStorage.getItem(STORAGE_KEYS.passcode) || '';
  if (sessIv || sessGm || sessGemini || sessPw) {
    return {
      iv: sessIv.trim(),
      gm: sessGm.trim(),
      gemini: sessGemini.trim(),
      passcode: sessPw.trim(),
      mode: 'session',
    };
  }
  return {
    iv: (localStorage.getItem(STORAGE_KEYS.iv) || '').trim(),
    gm: (localStorage.getItem(STORAGE_KEYS.gm) || '').trim(),
    gemini: (localStorage.getItem(STORAGE_KEYS.gemini) || '').trim(),
    passcode: (localStorage.getItem(STORAGE_KEYS.passcode) || '').trim(),
    mode: ((localStorage.getItem(STORAGE_KEYS.mode) as StorageMode) || 'local'),
  };
}

export function saveStoredKeys(
  iv: string,
  gm: string,
  gemini: string,
  passcode: string,
  mode: StorageMode,
): void {
  clearStoredKeys();
  localStorage.setItem(STORAGE_KEYS.mode, mode);
  const store = mode === 'session' ? sessionStorage : localStorage;
  if (iv.trim()) store.setItem(STORAGE_KEYS.iv, iv.trim());
  if (gm.trim()) store.setItem(STORAGE_KEYS.gm, gm.trim());
  if (gemini.trim()) store.setItem(STORAGE_KEYS.gemini, gemini.trim());
  if (passcode.trim()) store.setItem(STORAGE_KEYS.passcode, passcode.trim());
}

export function clearStoredKeys(): void {
  localStorage.removeItem(STORAGE_KEYS.iv);
  localStorage.removeItem(STORAGE_KEYS.gm);
  localStorage.removeItem(STORAGE_KEYS.gemini);
  localStorage.removeItem(STORAGE_KEYS.passcode);
  sessionStorage.removeItem(STORAGE_KEYS.iv);
  sessionStorage.removeItem(STORAGE_KEYS.gm);
  sessionStorage.removeItem(STORAGE_KEYS.gemini);
  sessionStorage.removeItem(STORAGE_KEYS.passcode);
}

function buildHeaders(keys: StoredKeys): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (keys.iv) headers['X-Intervals-Api-Key'] = keys.iv;
  if (keys.gm) headers['X-Garmin-Api-Key'] = keys.gm;
  if (keys.gemini) headers['X-Gemini-Api-Key'] = keys.gemini;
  if (keys.passcode) headers['X-Access-Token'] = keys.passcode;
  return headers;
}

export type FetchDashboardResult =
  | { kind: 'ok'; data: DashboardResponse }
  | { kind: 'needs_keys'; message: string }
  | { kind: 'unauthorized'; message: string };

export async function fetchDashboardFromApi(options: {
  refresh: boolean;
  anon: boolean;
  keys: StoredKeys;
}): Promise<FetchDashboardResult> {
  const params = new URLSearchParams();
  if (options.refresh) params.set('refresh', 'true');
  if (options.anon) params.set('anon', 'true');

  const resp = await fetch(`${API_BASE_URL}/api/v1/dashboard?${params.toString()}`, {
    method: 'GET',
    headers: buildHeaders(options.keys),
    cache: 'no-store',
  });

  if (resp.status === 401) {
    const errBody = await resp.json().catch(() => ({}));
    return {
      kind: 'unauthorized',
      message: errBody.message || '此伺服器預設數據受通行碼保護，請喺「API Key 設定」填入通行碼或你自己嘅 API Key。',
    };
  }

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Spring Boot API 回應錯誤 (HTTP ${resp.status}) ${text.slice(0, 140)}`);
  }

  const body = (await resp.json()) as DashboardResponse | NeedsKeysPayload;
  if ('needs_keys' in body && body.needs_keys) {
    return { kind: 'needs_keys', message: body.message };
  }
  return { kind: 'ok', data: body as DashboardResponse };
}

export async function fetchRestEndpointPreview(
  endpointPath: string,
  anon: boolean,
  keys: StoredKeys,
): Promise<unknown> {
  const sep = endpointPath.includes('?') ? '&' : '?';
  const url = `${API_BASE_URL}${endpointPath}${anon ? `${sep}anon=true` : ''}`;
  const resp = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(keys),
    cache: 'no-store',
  });
  if (resp.status === 204) {
    return { status: 204, note: 'No Content (過去 24–48 小時未有新活動)' };
  }
  return resp.json();
}

export async function sendCoachChatMessage(options: {
  question: string;
  history: ChatTurnDto[];
  snapshot: DashboardResponse | null;
  anon: boolean;
  keys: StoredKeys;
}): Promise<CoachChatResponse> {
  const params = new URLSearchParams();
  if (options.anon) params.set('anon', 'true');
  const qs = params.toString();

  const resp = await fetch(`${API_BASE_URL}/api/v1/coaching/chat${qs ? `?${qs}` : ''}`, {
    method: 'POST',
    headers: {
      ...buildHeaders(options.keys),
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
    body: JSON.stringify({
      question: options.question,
      history: options.history,
      snapshot: options.snapshot,
    }),
  });

  if (!resp.ok) {
    const errBody = await resp.json().catch(() => null);
    const msg =
      errBody && typeof errBody.message === 'string'
        ? errBody.message
        : `呼叫 AI 教練失敗 (HTTP ${resp.status})`;
    throw new Error(msg);
  }

  return (await resp.json()) as CoachChatResponse;
}

export type FetchCalendarResult =
  | { kind: 'ok'; data: TrainingCalendarResponse }
  | { kind: 'needs_keys'; message: string }
  | { kind: 'unauthorized'; message: string };

export async function fetchTrainingCalendarFromApi(options: {
  year?: number;
  month?: number;
  includeHistory: boolean;
  refresh: boolean;
  anon: boolean;
  keys: StoredKeys;
}): Promise<FetchCalendarResult> {
  const params = new URLSearchParams();
  if (options.year != null) params.set('year', String(options.year));
  if (options.month != null) params.set('month', String(options.month));
  params.set('include_history', options.includeHistory ? 'true' : 'false');
  if (options.refresh) params.set('refresh', 'true');
  if (options.anon) params.set('anon', 'true');

  const resp = await fetch(`${API_BASE_URL}/api/v1/training/calendar?${params.toString()}`, {
    method: 'GET',
    headers: buildHeaders(options.keys),
    cache: 'no-store',
  });

  if (resp.status === 401) {
    const errBody = await resp.json().catch(() => ({}));
    return {
      kind: 'unauthorized',
      message:
        errBody.message ||
        '此伺服器預設數據受通行碼保護，請喺「API Key 設定」填入通行碼或你自己嘅 API Key。',
    };
  }

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Spring Boot API 回應錯誤 (HTTP ${resp.status}) ${text.slice(0, 140)}`);
  }

  const body = (await resp.json()) as TrainingCalendarResponse | NeedsKeysPayload;
  if ('needs_keys' in body && body.needs_keys) {
    return { kind: 'needs_keys', message: body.message };
  }
  return { kind: 'ok', data: body as TrainingCalendarResponse };
}
