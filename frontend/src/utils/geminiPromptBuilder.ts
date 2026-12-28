import type { DashboardResponse } from '../types/telemetry';

export const DEFAULT_PERSONAL_GEMINI_URL = 'https://gemini.google.com/app';
const PERSONAL_GEMINI_URL_KEY = 'ig_personal_gemini_url';

export function getSavedPersonalGeminiUrl(): string {
  try {
    const saved = (localStorage.getItem(PERSONAL_GEMINI_URL_KEY) || '').trim();
    return saved || DEFAULT_PERSONAL_GEMINI_URL;
  } catch {
    return DEFAULT_PERSONAL_GEMINI_URL;
  }
}

export function savePersonalGeminiUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const normalized =
    trimmed && /^https?:\/\//i.test(trimmed) ? trimmed : DEFAULT_PERSONAL_GEMINI_URL;
  try {
    if (!trimmed || normalized === DEFAULT_PERSONAL_GEMINI_URL) {
      localStorage.removeItem(PERSONAL_GEMINI_URL_KEY);
    } else {
      localStorage.setItem(PERSONAL_GEMINI_URL_KEY, normalized);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function buildPersonalGeminiPrompt(
  data: DashboardResponse | null,
  rawQuestion: string,
  anon: boolean,
): string {
  const question =
    rawQuestion.trim() ||
    '請綜合評估我今日身體恢復狀況，建議今日最適合嘅訓練強度／課表同今晚恢復重點。';

  if (!data) {
    return [
      '請結合你對我嘅個人記憶（過往訓練目標、傷患史、習慣偏好），用自然地道香港廣東話回答以下問題：',
      '',
      `【我嘅問題】`,
      question,
    ].join('\n');
  }

  const lines: string[] = [];
  const meta = data.meta;
  const v = data.vitals;
  const latest = v?.latest;
  const prev = v?.previous;
  const hrv = data.hrv?.today;
  const sleep = data.sleep?.today;
  const bb = data.body_battery?.today;
  const act = data.activity;
  const coaching = data.coaching;

  lines.push(
    '請結合你對我嘅個人記憶（包括我過往嘅賽事目標、傷患紀錄、配速同訓練習慣）以及以下最新實時訓練同恢復數據，用自然地道香港廣東話畀我具體建議：',
  );
  lines.push('');
  lines.push(
    `【實時數據快照｜${meta?.window?.today || latest?.date || '今日'}｜更新時間 ${meta?.fetched_at_local || '—'}】`,
  );

  if (coaching) {
    lines.push(
      `- 訓練準備度 (Readiness)：${coaching.readiness_score}/100（${coaching.readiness_level || '—'}）`,
    );
  }

  if (latest) {
    const tsbStr = `${latest.tsb > 0 ? '+' : ''}${latest.tsb.toFixed(1)}`;
    const prevTsb =
      prev?.tsb !== undefined ? `（尋日 ${prev.tsb > 0 ? '+' : ''}${prev.tsb.toFixed(1)}）` : '';
    lines.push(
      `- 體能負荷：Fitness (CTL) ${latest.ctl.toFixed(1)}｜Fatigue (ATL) ${latest.atl.toFixed(1)}｜Form (TSB) ${tsbStr}${prevTsb}｜ACWR ${latest.acwr.toFixed(2)}｜Ramp ${latest.ramp_rate >= 0 ? '+' : ''}${latest.ramp_rate}`,
    );
  }

  const fitnessParts: string[] = [];
  if (v?.vo2_max != null) {
    fitnessParts.push(
      `VO2 Max ${v.vo2_max.toFixed(1)}${v.vo2_rank ? `（${v.vo2_rank.level_zh}・${v.vo2_rank.percentile_label}）` : ''}`,
    );
  }
  if (v?.fitness_age != null) {
    fitnessParts.push(
      `體能年齡 ${v.fitness_age} 歲${!anon && v.chronological_age ? `（實際 ${v.chronological_age} 歲）` : ''}`,
    );
  }
  if (fitnessParts.length > 0) {
    lines.push(`- 心肺指標：${fitnessParts.join('｜')}`);
  }

  if (hrv || latest?.hrv != null) {
    const hrvVal = hrv?.last_night_avg ?? latest?.hrv;
    const hrvBits = [`昨晚 ${hrvVal != null ? `${Math.round(hrvVal)} ms` : '—'}`];
    if (hrv?.status) hrvBits.push(`狀態 ${hrv.status}`);
    if (hrv?.weekly_avg != null) hrvBits.push(`7日均 ${Math.round(hrv.weekly_avg)} ms`);
    if (hrv?.balanced_low != null && hrv?.balanced_upper != null) {
      hrvBits.push(`個人平衡區 ${hrv.balanced_low}–${hrv.balanced_upper} ms`);
    }
    lines.push(`- HRV：${hrvBits.join('｜')}`);
  }

  if (sleep || latest?.sleep_seconds != null) {
    const score = sleep?.score ?? (latest?.sleep_score != null ? Math.round(latest.sleep_score) : null);
    const dur = sleep?.duration_hk || latest?.sleep_hk || '—';
    const sleepBits = [`${score != null ? `${score}分 · ` : ''}${dur}`];
    if (sleep) {
      sleepBits.push(
        `深睡 ${sleep.deep_pct}% (${sleep.deep_hk}) / 淺睡 ${sleep.light_pct}% / REM ${sleep.rem_pct}% (${sleep.rem_hk}) / 夜醒 ${sleep.awake_count} 次`,
      );
      if (sleep.start_hm && sleep.end_hm) {
        sleepBits.push(`時段 ${sleep.start_hm}–${sleep.end_hm}`);
      }
      if (sleep.recommended_need_hk) {
        sleepBits.push(`今晚建議睡眠 ${sleep.recommended_need_hk}`);
      }
    }
    lines.push(`- 昨晚睡眠：${sleepBits.join('｜')}`);
  }

  if (bb || latest?.bb_max != null) {
    const peak = bb?.max ?? latest?.bb_max;
    const cur = bb?.latest ?? latest?.bb_latest;
    const chg = bb?.charged ?? latest?.bb_charged;
    const drn = bb?.drained ?? latest?.bb_drained;
    lines.push(
      `- Body Battery（今日）：峰值 ${peak ?? '—'}｜現餘 ${cur ?? '—'}｜充電 +${chg ?? '—'}｜消耗 -${drn ?? '—'}`,
    );
  }

  const vitalMisc: string[] = [];
  if (latest?.rhr != null) {
    vitalMisc.push(`靜息心率 ${latest.rhr} bpm${v?.rhr_7d_avg ? `（7日均 ${v.rhr_7d_avg}）` : ''}`);
  }
  if (v?.stress_today != null) {
    vitalMisc.push(
      `全天壓力 ${v.stress_today}${v.stress_rest_pct != null ? `（休息佔 ${v.stress_rest_pct}%）` : ''}`,
    );
  }
  if (v?.spo2_sleep_avg != null) {
    vitalMisc.push(
      `睡眠血氧均 ${v.spo2_sleep_avg}%${v.spo2_sleep_min != null ? `（最低 ${v.spo2_sleep_min}%）` : ''}`,
    );
  }
  if (vitalMisc.length > 0) {
    lines.push(`- 其他恢復指標：${vitalMisc.join('｜')}`);
  }

  if (act) {
    const actName = anon ? '戶外有氧訓練' : act.name;
    const actBits = [
      `${actName}（${act.start_local}）`,
      `${act.distance_km} km / ${act.duration_clock}`,
      `均速 ${act.pace}/km${act.gap ? `（GAP ${act.gap}/km）` : ''}`,
      `均心 ${act.avg_hr ?? '—'} / 最高 ${act.max_hr ?? '—'} bpm`,
    ];
    if (act.elev_gain_m != null) actBits.push(`爬升 +${act.elev_gain_m}m`);
    if (act.icu_load != null) actBits.push(`Load ${act.icu_load}`);
    if (act.z1_z2_pct != null) actBits.push(`Z1–Z2 佔 ${act.z1_z2_pct}%`);
    if (act.aerobic_te != null) {
      actBits.push(`TE 有氧 ${act.aerobic_te} / 無氧 ${act.anaerobic_te ?? 0}`);
    }
    if (act.cadence_spm != null) {
      actBits.push(
        `步頻 ${act.cadence_spm} spm${act.gct_ms ? ` / 觸地 ${act.gct_ms} ms` : ''}${act.vertical_ratio_pct ? ` / 垂直比 ${act.vertical_ratio_pct}%` : ''}`,
      );
    }
    lines.push(`- 最近一課訓練：${actBits.join('｜')}`);
  }

  // Compact 7-day trend
  const rows = (data.timeline || []).slice(-7);
  if (rows.length >= 2) {
    lines.push('');
    lines.push('【近 7 日走勢】');
    for (const r of rows) {
      const tsbS = `${r.tsb > 0 ? '+' : ''}${r.tsb.toFixed(1)}`;
      const hrvS = r.hrv != null ? `${Math.round(r.hrv)}ms` : '—';
      const slpS =
        r.sleep_score != null ? `${Math.round(r.sleep_score)}分(${r.sleep_hk})` : r.sleep_hk;
      const rhrS = r.rhr != null ? `RHR ${r.rhr}` : '';
      lines.push(
        `  ${r.date}：CTL ${r.ctl.toFixed(1)} / ATL ${r.atl.toFixed(1)} / TSB ${tsbS}｜HRV ${hrvS}｜睡眠 ${slpS}${rhrS ? `｜${rhrS}` : ''}`,
      );
    }
  }

  // Personal Bests summary
  const validRunPbs = (v?.running_pbs || []).filter((p) => p.seconds != null);
  const validTriPbs = (v?.triathlon_pbs || []).filter((p) => p.seconds != null);
  if (validRunPbs.length > 0 || validTriPbs.length > 0) {
    const pbBits = [
      ...validRunPbs.map((p) => `${p.label} ${p.time_clock} (${p.pace}/km)`),
      ...validTriPbs.map((p) => `${p.label} ${p.time_clock}`),
    ];
    lines.push('');
    lines.push(`【個人最佳紀錄】${pbBits.join('｜')}`);
  }

  lines.push('');
  lines.push('【我嘅問題】');
  lines.push(question);

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
