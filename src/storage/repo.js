// 기록·설정 저장소 — 설계 §2.2~2.5. 세션 기록이 원본, 진도(progress)·통계(stats)는 다시 계산 가능한 캐시.
// AI 키('ai.key')는 여기서 다루지 않고, 내보내기에도 절대 넣지 않는다.

import { SCHEMA_VERSION } from './local.js';
import { emptyProgress, applyEvaluation, recordRemovals } from '../domain/adapt.js';
import { rebuildStats } from '../domain/xp.js';

const APP = 'yuha-figure-hometrain';

export const DEFAULT_SETTINGS = {
  volume: 80,
  beeps: true,
  chimes: true,
  theme: 'auto',          // auto | day | night | outdoor
  quietEnabled: true,     // 아파트 야간 저소음 (D5)
  quietFromHour: 21,
  places: ['home'],       // 마지막으로 고른 장소
  hidden: [],             // 보관함에서 숨긴 동작
  videoMap: {},           // exerciseId → clipId (IndexedDB)
  examDate: null,         // 'YYYY-MM-DD' 심사일 (AI 입력용)
  growthSpurt: false,     // "요즘 키가 빨리 커요" → 점프 착지 상한 40 (domain/load.js)
  iceWed: null,           // 격주 수요일 빙상의 첫 날 '2027-01-06' | '2027-01-13' (domain/schedule.js)
  iceWeek: null,          // { weekStart: 월요일, hours } 이번 주 빙상 시간 (엄마가 설정에서)
};

// 백업 파일 안쪽 검사 — 깨진 기록이 하나라도 저장되면 메뉴·달력이 열리지 않는다
const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
const isDate = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const optional = (x, ok) => x == null || ok(x);
const validSession = s => isObj(s) && typeof s.id === 'string' && isDate(s.date)
  && ['results', 'planned'].every(k => optional(s[k], v => Array.isArray(v) && v.every(isObj)));
const validDay = ([key, d]) => isDate(key) && isObj(d) && d.date === key && optional(d.note, v => typeof v === 'string')
  && optional(d.iceMin, v => Number.isFinite(v) && v >= 0) && optional(d.updatedAt, Number.isFinite);

const byTime = (a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0);

// 기록을 처음부터 다시 돌려 진도 계산 (빼기 기록 → 평가 순)
export function replayProgress(sessions) {
  let p = emptyProgress();
  for (const s of [...sessions].sort(byTime)) {
    if (s.removed?.length) p = recordRemovals(p, s.removed, s.date);
    if (s.evaluation) p = applyEvaluation(p, s, s.evaluation);
  }
  return p;
}

export function createRepo(store) {
  const sessions = () => store.get('sessions', []);

  function refreshCaches(list) {
    store.set('progress', replayProgress(list));
    store.set('stats', rebuildStats(list));
  }

  function writeSessions(list) {
    const r = store.set('sessions', list, { backup: true });
    if (r.ok) refreshCaches(list);
    return r;
  }

  function saveSession(session) {
    const list = sessions().filter(s => s.id !== session.id);
    list.push(session);
    list.sort(byTime);
    return writeSessions(list);
  }

  // 하루 기록(일지·빙상 시간) — 설계 2026-12-27 §6. { [날짜]: { date, note, iceMin, updatedAt } }
  const days = () => store.get('days', {});
  const day = date => days()[date] ?? null;
  const saveDay = (date, patch) => store.set('days', { ...days(), [date]: { ...day(date), ...patch, date, updatedAt: Date.now() } }, { backup: true });
  const stampDay = date => writeSessions(sessions().map(s => (s.date === date ? { ...s, journalChecked: true, stamp: true } : s)));

  const progress = () => store.get('progress') ?? replayProgress(sessions());
  const stats = () => store.get('stats') ?? rebuildStats(sessions());
  const settings = () => ({ ...DEFAULT_SETTINGS, ...store.get('settings', {}) });
  const saveSettings = patch => store.set('settings', { ...store.get('settings', {}), ...patch });

  function exportJson() {
    return {
      app: APP,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      sessions: sessions(),
      days: days(),
      settings: store.get('settings', {}),
    };
  }

  // 지금 있는 기록·도장·평가가 백업에 없으면(옛 파일을 골랐을 때) force 없이는 바꾸지 않는다
  function importJson(obj, { force = false } = {}) {
    if (obj?.app !== APP) return { ok: false, error: 'notOurs' };
    if (!(obj.schemaVersion <= SCHEMA_VERSION)) return { ok: false, error: 'newerVersion' };
    if (!Array.isArray(obj.sessions) || !obj.sessions.every(validSession)
      || (obj.settings != null && !isObj(obj.settings))
      || (obj.days != null && !(isObj(obj.days) && Object.entries(obj.days).every(validDay)))) {
      return { ok: false, error: 'broken' };
    }
    const newDays = obj.days ?? {};
    const inBackup = new Map(obj.sessions.map(s => [s.id, s]));
    const lost = sessions().filter(s => {
      const b = inBackup.get(s.id);
      return !b || (s.stamp && !b.stamp) || (s.evaluation && !b.evaluation);
    }).length
      + Object.values(days()).filter(d => {
        const b = newDays[d.date];
        if (!b) return !!(d.note || d.iceMin);
        return d.updatedAt > (b.updatedAt ?? 0) && (d.note !== b.note || d.iceMin !== b.iceMin);
      }).length;
    if (lost && !force) return { ok: false, error: 'wouldLose', lost };
    // 하나라도 실패하면 반쪽만 바뀌지 않게 되돌린다
    const before = Object.fromEntries(['days', 'days.bak', 'sessions.bak'].map(k => [k, store.get(k)]));
    const rd = store.set('days', newDays, { backup: true });
    if (!rd.ok) return rd;
    const r = writeSessions([...obj.sessions].sort(byTime));
    if (!r.ok) {
      // 방금 커진 .bak 을 먼저 비워야 원래 일지가 들어갈 자리가 반드시 생긴다(세션 원본은 안 바뀐 상태)
      for (const k of ['days.bak', 'sessions.bak']) store.remove(k);
      for (const [k, v] of Object.entries(before)) if (v == null) store.remove(k); else store.set(k, v);
      return r;
    }
    store.set('settings', obj.settings ?? {});
    return { ok: true, sessions: obj.sessions.length };
  }

  const rebuild = () => refreshCaches(sessions());

  return { sessions, saveSession, days, day, saveDay, stampDay, progress, stats, settings, saveSettings, exportJson, importJson, rebuild };
}
