// 기록·설정 저장소 — 설계 §2.2~2.5. 세션 기록이 원본, 진도(progress)·통계(stats)는 다시 계산 가능한 캐시.
// AI 키('ai.key')는 여기서 다루지 않고, 내보내기에도 절대 넣지 않는다.

import { stampSession } from '../domain/sticker.js';
import { SCHEMA_VERSION } from './local.js';
import { emptyProgress, applyEvaluation, recordRemovals } from '../domain/adapt.js';
import { rebuildStats } from '../domain/xp.js';
import { ICE_WEEK, iceWeeks, typedIce } from '../domain/load.js';
import { keepOld, mergeRecords, sessionAt, stableJson } from '../domain/merge.js';
import { AREAS } from '../domain/weather.js';
import { REQUEST_KINDS, REQUEST_MAX } from '../domain/requests.js';
import { RECIPE_MAX, RECIPE_NAME_MAX } from '../domain/recipes.js';

const APP = 'yuha-figure-hometrain';
export const MEMO_MAX = 20;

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
  iceWed: '2027-01-06',   // 격주 수요일 빙상의 첫 날(1/6 시작, 사용자 확인 2026-12-28). 설정에서 '2027-01-13' 으로 바꿀 수 있음 (domain/schedule.js)
  iceWeek: null,          // 2026-12 판이 적은 한 주 빙상 시간 { weekStart, hours }. 이제는 주마다 'iceWeek-월요일' 칸(domain/load.js)
  gymJump: false,         // "헬스장에서 점프해도 돼요" — 켜기 전엔 헬스장에서 조용한 점프만 (domain/planner.js)
  area: null,             // 날씨를 볼 동네 키 (domain/weather.js AREAS)
  weeks: {},              // { 월요일: { review, volume, wedIce, days, confirmedAt } } 일요일 점검·다음 주 계획 (domain/week.js)
};

// 백업 파일 안쪽 검사 — 깨진 기록이 하나라도 저장되면 메뉴·달력이 열리지 않는다
const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
const OPINION_STATUS = ['new', 'sent', 'done'];
const isDate = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const optional = (x, ok) => x == null || ok(x);
const validSession = s => isObj(s) && typeof s.id === 'string' && isDate(s.date)
  && ['results', 'planned'].every(k => optional(s[k], v => Array.isArray(v) && v.every(isObj)));
const validDay = ([key, d]) => isDate(key) && isObj(d) && d.date === key && optional(d.note, v => typeof v === 'string')
  && optional(d.memo, v => typeof v === 'string') && optional(d.iceMin, v => Number.isFinite(v) && v >= 0) && ['updatedAt', 'noteAt', 'iceAt', 'memoAt'].every(k => optional(d[k], Number.isFinite))
  && optional(d.old, v => Array.isArray(v) && v.every(o => isObj(o) && ['note', 'memo'].includes(o.k) && typeof o.v === 'string' && Number.isFinite(o.t)));

// 가족이 함께 쓰는 설정(서버로 맞춤)과 값 검사. 나머지 설정(소리·화면·장소·영상)은 기기마다 따로.
const SHARED = {
  examDate: isDate,
  growthSpurt: v => typeof v === 'boolean',
  iceWed: isDate,
  iceWeek: v => isObj(v) && isDate(v.weekStart) && Number.isFinite(v.hours),
  parentNote: v => typeof v === 'string' && v.length <= 200,
  area: v => AREAS.some(a => a.key === v),
  gymJump: v => typeof v === 'boolean',
  // weeks(다음 주 계획)는 안 넣음. 점검 글만 주마다 한 칸(review-월요일)으로 가족 서버에 오래 둔다
};
const REVIEW = /^review-\d{4}-\d{2}-\d{2}$/;
const sharedCheck = k => (Object.hasOwn(SHARED, k) ? SHARED[k] : ICE_WEEK.test(k) ? v => Number.isFinite(v) && v >= 0 : REVIEW.test(k) ? isObj : null);
const sharedKeys = (...objs) => [...new Set(objs.flatMap(Object.keys))].filter(sharedCheck);
const validShared = ([k, c]) => !!sharedCheck(k) && isObj(c) && Number.isFinite(c.t) && optional(c.v, sharedCheck(k));

// 쿠폰 — 계획 2026-12-27-coupons-plan 1. id 는 서버 문서 이름과 화면 속성에 들어가므로 글자를 제한한다
const isId = x => typeof x === 'string' && /^[A-Za-z0-9-]+$/.test(x);
const isCost = (x, min = 1) => Number.isInteger(x) && x >= min;
const couponDoc = d => isObj(d) && isId(d.id) && Number.isFinite(d.updatedAt);
const COUPONS = {
  gifts: d => couponDoc(d) && typeof d.name === 'string' && d.name.length > 0 && d.name.length <= 40
    && isCost(d.cost) && d.cost <= 100000 && optional(d.off, v => typeof v === 'boolean'),
  requests: d => couponDoc(d) && typeof d.gift === 'string' && typeof d.name === 'string' && isCost(d.cost)
    && isDate(d.date) && optional(d.cancelled, v => typeof v === 'boolean'),
  answers: d => couponDoc(d) && typeof d.ok === 'boolean' && isCost(d.cost, 0) && typeof d.name === 'string',
  // 모르는 동작 번호도 남긴다 (새 판에서 만든 레시피를 옛 판이 버리지 않게)
  recipes: d => couponDoc(d) && typeof d.name === 'string' && !!d.name.trim() && [...d.name].length <= RECIPE_NAME_MAX
    && Array.isArray(d.items) && d.items.length > 0 && d.items.length <= RECIPE_MAX && d.items.every(isId) && new Set(d.items).size === d.items.length
    && Number.isFinite(d.createdAt) && optional(d.off, v => typeof v === 'boolean'),
  // 의견 상자(만들고 싶은 기능·불편한 점) — 서버 문서 q_<id>. 공개 저장소엔 안 가고, 중계가 비공개 저장소 Issue 로만 올림
  opinions: d => couponDoc(d) && d.kind in REQUEST_KINDS && typeof d.text === 'string' && !!d.text.trim() && d.text.length <= REQUEST_MAX
    && Number.isFinite(d.at) && OPINION_STATUS.includes(d.status) && ['kid', 'admin'].includes(d.by),
};
const dayTexts = d => [{ k: 'note', v: d.note }, { k: 'memo', v: d.memo }, ...(d.old ?? [])].filter(o => o.v).map(o => `${o.k}:${o.v}`);
const validEntry = kind => ([id, d]) => COUPONS[kind](d) && d.id === id;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// 2026-12-27 전 번호(S-날짜-순서)는 두 기기에서 겹칠 수 있어 시작 시각을 붙여 읽는다. 같은 기록은 어디서 읽어도 같은 번호
const withFullId = s => (s.startedAt && /^S-\d{4}-\d\d-\d\d-\d+$/.test(s.id) ? { ...s, id: `${s.id}-${s.startedAt.toString(36)}` } : s);

const byTime = (a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0);

// 하나씩 골라 한 날은 평가가 하루 한 번: 그 전에 한 그날 하나짜리들을 평가한 기록에 합쳐 본다. 같은 동작은 한 번만
function evaluatedDay(s, list) {
  const day = list.filter(x => x === s || (x.source === 'single' && x.date === s.date && (x.startedAt ?? 0) <= (s.startedAt ?? 0)));
  const did = new Map(day.flatMap(x => x.results ?? []).filter(r => r.setsDone > 0).map(r => [r.exerciseId, r]));
  return { ...s, planned: day.flatMap(x => x.planned ?? []), results: [...did.values()] };
}

// 기록을 처음부터 다시 돌려 진도 계산 (빼기 기록 → 평가 순)
export function replayProgress(sessions) {
  let p = emptyProgress();
  for (const s of [...sessions].sort(byTime)) {
    if (s.removed?.length) p = recordRemovals(p, s.removed, s.date);
    if (s.evaluation) p = applyEvaluation(p, evaluatedDay(s, sessions), s.evaluation);
  }
  return p;
}

// onWrite: 이 기기에서 기록·설정을 저장할 때마다(서버에서 받은 것을 합칠 때는 아님)
export function createRepo(store, { now = () => Date.now(), onWrite = () => {} } = {}) {
  const sessions = () => store.get('sessions', []).map(withFullId);
  // 고친 시각. 기기 시계가 뒤로 가도 앞서 고친 것보다 늦게 — 아니면 다른 기기가 옛 내용을 되살린다
  const stamp = (...before) => Math.max(now(), ...before.map(t => (t ?? 0) + 1));
  let imports = 0; // 백업을 불러온 횟수 — 맞추는 도중에 바뀌면 sync.js 가 멈춘다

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
    const all = sessions();
    const old = all.find(s => s.id === session.id);
    const list = all.filter(s => s !== old);
    list.push({ ...session, updatedAt: stamp(old && sessionAt(old)) });
    list.sort(byTime);
    return writeSessions(list);
  }

  // 하루 기록(일지·빙상 시간) — 설계 2026-12-27 §6. { [날짜]: { date, note, noteAt, iceMin, iceAt, memo, memoAt, updatedAt } }
  const days = () => store.get('days', {});
  const day = date => days()[date] ?? null;
  // noteAt·iceAt·memoAt: 그 칸을 마지막으로 '바꾼' 시각 — 두 기기 기록을 합칠 때 칸마다 비교(domain/merge.js)
  // guess: 시간표로 짐작한 빙상 시간 — 가장 옛 시각(1)으로 남겨, 어느 기기에서든 손으로 적은 값이 이긴다
  function saveDay(date, patch, { guess = false } = {}) {
    const old = day(date);
    const next = { ...old, ...patch, date, updatedAt: stamp(old?.updatedAt) };
    if (next.memo != null) next.memo = [...next.memo].slice(0, MEMO_MAX).join(''); // 달력 칸에 보이는 짧은 글
    for (const [k, at] of [['note', 'noteAt'], ['iceMin', 'iceAt'], ['memo', 'memoAt']]) {
      const was = old?.[k] == null ? undefined : old[at] ?? old.updatedAt; // 옛 기록은 칸 시각이 없다 → 하루 시각을 물려줌
      if (next[k] !== old?.[k]) next[at] = stamp(was); else if (was != null) next[at] = was;
    }
    if (guess && old?.iceMin == null) next.iceAt = 1;
    // 고치거나 비운 글은 앞 글로 남긴다 (나중에 운동 일지로 모아 보려고 — 설계 2026-12-30)
    const before = [['note', 'noteAt'], ['memo', 'memoAt']].map(([k, at]) => ({ k, v: old?.[k], t: old?.[at] ?? old?.updatedAt ?? 0 }));
    const { old: kept } = keepOld([...(old?.old ?? []), ...before], next);
    if (kept) next.old = kept; else delete next.old;
    return store.set('days', { ...days(), [date]: next }, { backup: true });
  }
  // pick: 아이가 고른 도장 그림(0~20). 없으면 그림은 그대로 둔다
  function stampDay(date, pick = null) {
    const target = pick == null ? null : stampSession(sessions(), date)?.id;
    return writeSessions(sessions().map(s => {
      const picked = s.id === target && s.sticker !== pick;
      if (s.date !== date || (s.stamp && !picked)) return s;
      return { ...s, journalChecked: true, stamp: true, ...(picked ? { sticker: pick } : {}), updatedAt: stamp(sessionAt(s)) };
    }));
  }

  const progress = () => store.get('progress') ?? replayProgress(sessions());
  const stats = () => store.get('stats') ?? rebuildStats(sessions());
  const settings = () => ({ ...DEFAULT_SETTINGS, ...store.get('settings', {}) });
  const saveSettings = patch => writeSettings({ ...store.get('settings', {}), ...patch });
  // 값과 고친 시각은 늘 함께: 하나라도 못 쓰면 둘 다 그대로 (값만 바뀌면 맞출 때 옛 값이 이길 수 있다)
  function putSettings(next, at) {
    const before = store.get('settingsAt', {});
    const ra = store.set('settingsAt', at);
    if (!ra.ok) return ra;
    const r = store.set('settings', next);
    if (!r.ok) store.set('settingsAt', before);
    return r;
  }
  // 함께 쓰는 설정은 바뀐 칸에 고친 시각을 남긴다 { [이름]: 시각 }
  function writeSettings(next) {
    const old = store.get('settings', {});
    const at = { ...store.get('settingsAt', {}) }, other = store.get('settingsOther', {});
    for (const k of sharedKeys(old, next)) if (stableJson(old[k] ?? null) !== stableJson(next[k] ?? null)) at[k] = stamp(at[k], other[k]?.t);
    return putSettings(next, at);
  }

  // 주 계획에만 있던 점검 글(옛 판·옛 백업)을 점검 칸에 채운다. 시각이 없어서 다른 기기에서 고친 글에는 진다
  function fillReviews() {
    const s = store.get('settings', {});
    const missing = Object.entries(s.weeks ?? {}).map(([w, x]) => [`review-${w}`, x?.review]).filter(([k, v]) => REVIEW.test(k) && isObj(v) && !(k in s));
    if (missing.length) putSettings({ ...s, ...Object.fromEntries(missing) }, store.get('settingsAt', {}));
  }

  const gifts = () => store.get('gifts', {});
  const requests = () => store.get('requests', {});
  const answers = () => store.get('answers', {});
  function putCoupon(kind, doc) {
    const all = store.get(kind, {});
    const next = { ...doc, updatedAt: stamp(all[doc.id]?.updatedAt) };
    if (!COUPONS[kind](next)) return { ok: false, error: 'invalid' };
    return store.set(kind, { ...all, [next.id]: next }, { backup: true });
  }
  function saveGift({ id = newId(), name, cost, off }) {
    return putCoupon('gifts', { ...gifts()[id], id, name: String(name ?? '').trim(), cost, ...(off == null ? {} : { off }) });
  }
  // 이름·점수는 신청할 때 베껴 둔다 (나중에 선물을 고쳐도 신청은 그대로)
  function requestGift(giftId, date) {
    const g = gifts()[giftId];
    if (!g || g.off) return { ok: false, error: 'invalid' };
    return putCoupon('requests', { id: newId(), gift: g.id, name: g.name, cost: g.cost, date });
  }
  function cancelRequest(id) {
    const r = requests()[id];
    if (!r || answers()[id]) return { ok: false, error: 'invalid' };
    return putCoupon('requests', { ...r, cancelled: true });
  }
  function answerRequest(id, ok) {
    const r = requests()[id];
    if (!r || (r.cancelled && !answers()[id])) return { ok: false, error: 'invalid' };
    return putCoupon('answers', { id, ok, cost: r.cost, name: r.name });
  }

  // 서버와 맞추는 것 전부 (sync/sync.js). settingsOther = 이 판이 모르거나 못 쓰는 설정: 안 쓰고 그대로 돌려준다(두 기기가 끝없이 고쳐 쓰지 않게)
  function syncData() {
    const s = store.get('settings', {}), at = store.get('settingsAt', {});
    const shared = Object.fromEntries(sharedKeys(s, at).map(k => [k, { v: s[k] ?? null, t: at[k] ?? 0 }]));
    return mergeRecords({ sessions: sessions(), days: days(), shared, gifts: gifts(), requests: requests(), answers: answers(), opinions: store.get('opinions', {}), recipes: store.get('recipes', {}) },
      { sessions: [], days: {}, shared: store.get('settingsOther', {}) });
  }

  // 서버에서 받은 기록 합치기. 지우지 않고, 깨진 기록은 버린다
  function mergeIn(got) {
    const cur = syncData();
    const next = mergeRecords(cur, {
      sessions: got.sessions.filter(s => validSession(s) && optional(s.updatedAt, Number.isFinite)),
      days: Object.fromEntries(Object.entries(got.days).filter(validDay)),
      shared: Object.fromEntries(Object.entries(got.shared).filter(([, c]) => isObj(c) && Number.isFinite(c.t))),
      ...Object.fromEntries(Object.keys(COUPONS).map(k => [k, Object.fromEntries(Object.entries(got[k] ?? {}).filter(validEntry(k)))])),
    });
    next.sessions.sort(byTime);
    const differs = k => stableJson(cur[k]) !== stableJson(next[k]);
    let changed = false;
    const steps = [
      ['days', () => store.set('days', next.days, { backup: true })],
      ['sessions', () => writeSessions(next.sessions)],
      ['shared', () => {
        const all = Object.entries(next.shared), cells = all.filter(validShared);
        const r = putSettings(
          { ...store.get('settings', {}), ...Object.fromEntries(cells.map(([k, c]) => [k, c.v])) },
          { ...store.get('settingsAt', {}), ...Object.fromEntries(cells.map(([k, c]) => [k, c.t])) },
        );
        return r.ok ? store.set('settingsOther', Object.fromEntries(all.filter(c => !validShared(c)))) : r;
      }],
      ...Object.keys(COUPONS).map(k => [k, () => store.set(k, next[k], { backup: true })]),
    ];
    for (const [k, write] of steps) {
      if (!differs(k)) continue;
      const r = write();
      if (!r.ok) return { ...r, changed };
      changed = true;
    }
    return { ok: true, changed };
  }

  // 의견 상자 — 최신 먼저. 상태를 바꾸면 updatedAt 이 늘어 기기끼리 늦게 고친 쪽으로 합쳐진다
  const opinions = () => Object.values(store.get('opinions', {})).sort((a, b) => b.at - a.at);
  function saveOpinion({ kind, text, by = 'admin' } = {}) {
    const at = stamp(...opinions().map(q => q.at));
    return putCoupon('opinions', { id: `q${newId()}`, kind, text: typeof text === 'string' ? text.trim() : '', at, status: 'new', by: by === 'kid' ? 'kid' : 'admin' });
  }
  // 나만의 레시피 — 치운 것도 off 로 남긴다 (다른 기기에서 되살아나지 않게)
  const recipes = () => Object.values(store.get('recipes', {}));
  function saveRecipe({ id = newId(), name, items, off } = {}) {
    const old = store.get('recipes', {})[id];
    const doc = { ...old, id, name: String(name ?? '').trim(), items, createdAt: old?.createdAt ?? stamp(...recipes().map(r => r.createdAt)), ...(off == null ? {} : { off }) };
    const r = putCoupon('recipes', doc);
    return r.ok ? { ...r, id } : r;
  }
  function markOpinions(ids, status) {
    const all = store.get('opinions', {}), hit = ids.filter(id => all[id]);
    if (!OPINION_STATUS.includes(status) || !hit.length) return { ok: false, error: 'invalid' };
    const next = { ...all };
    for (const id of hit) next[id] = { ...all[id], status, updatedAt: stamp(all[id].updatedAt) };
    return store.set('opinions', next, { backup: true });
  }

  function exportJson() {
    return {
      app: APP,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      sessions: sessions(),
      days: days(),
      settings: store.get('settings', {}),
      settingsAt: store.get('settingsAt', {}),
      gifts: gifts(),
      requests: requests(),
      answers: answers(),
      opinions: store.get('opinions', {}),
      recipes: store.get('recipes', {}),
    };
  }

  // 지금 있는 기록·도장·평가가 백업에 없으면(옛 파일을 골랐을 때) force 없이는 바꾸지 않는다
  function importJson(file, { force = false } = {}) {
    let obj = file;
    if (obj?.app !== APP) return { ok: false, error: 'notOurs' };
    if (!(obj.schemaVersion <= SCHEMA_VERSION)) return { ok: false, error: 'newerVersion' };
    if (!Array.isArray(obj.sessions) || !obj.sessions.every(validSession)
      || (obj.settings != null && !isObj(obj.settings))
      || (obj.days != null && !(isObj(obj.days) && Object.entries(obj.days).every(validDay)))
      || Object.keys(COUPONS).some(k => obj[k] != null && !(isObj(obj[k]) && Object.entries(obj[k]).every(validEntry(k))))) {
      return { ok: false, error: 'broken' };
    }
    obj = { ...obj, sessions: obj.sessions.map(withFullId) };
    const newDays = obj.days ?? {};
    const inBackup = new Map(obj.sessions.map(s => [s.id, s]));
    const lost = sessions().filter(s => {
      const b = inBackup.get(s.id);
      return !b || (s.stamp && !b.stamp) || (s.evaluation && !b.evaluation) || (s.sticker != null && b.sticker == null);
    }).length
      + Object.values(days()).filter(d => {
        const b = newDays[d.date];
        if (!b) return !!(d.note || d.iceMin || d.memo || d.old?.length);
        const has = new Set(dayTexts(b));
        if (dayTexts(d).some(x => !has.has(x))) return true; // 고치기 전 글까지
        return d.updatedAt > (b.updatedAt ?? 0) && (d.note !== b.note || d.iceMin !== b.iceMin || d.memo !== b.memo);
      }).length
      // 일요일 점검에서 확정한 주: 백업에 없거나, 백업 쪽이 같은 날 이전에 정한 다른 내용이면 사라짐. 점검 칸과 같은 주는 한 번만 셈
      + new Set([...Object.entries(settings().weeks ?? {}).filter(([k, w]) => {
        const b = isObj(obj.settings?.weeks) ? obj.settings.weeks[k] : null;
        return !b || ((w?.confirmedAt ?? '') >= (b.confirmedAt ?? '') && JSON.stringify(w) !== JSON.stringify(b));
      }).map(([k]) => k), ...Object.entries(settings()).filter(([k, v]) => {
        if (!REVIEW.test(k) || !v) return false;
        const b = obj.settings?.[k] ?? obj.settings?.weeks?.[k.slice(7)]?.review;
        return !b || ((store.get('settingsAt', {})[k] ?? 0) >= (obj.settingsAt?.[k] ?? 0) && stableJson(v) !== stableJson(b));
      }).map(([k]) => k.slice(7))]).size
      // 쿠폰: 백업에 없거나 지금 것이 더 새것
      + Object.keys(COUPONS).reduce((n, k) => n + Object.values(store.get(k, {})).filter(d => !(d.updatedAt <= obj[k]?.[d.id]?.updatedAt)).length, 0)
      + iceWeeks(settings()).filter(w => typedIce(settings(), w) > (typedIce(obj.settings ?? {}, w) ?? 0)).length;
    if (lost && !force) return { ok: false, error: 'wouldLose', lost };
    // 하나라도 실패하면 반쪽만 바뀌지 않게 되돌린다
    const maps = { days: newDays, ...Object.fromEntries(Object.keys(COUPONS).map(k => [k, obj[k] ?? {}])) };
    const before = Object.fromEntries([...Object.keys(maps).flatMap(k => [k, `${k}.bak`]), 'sessions.bak'].map(k => [k, store.get(k)]));
    let r = { ok: true };
    for (const [k, v] of Object.entries(maps)) if (r.ok) r = store.set(k, v, { backup: true });
    if (r.ok) r = writeSessions([...obj.sessions].sort(byTime));
    if (!r.ok) {
      // 방금 커진 .bak 을 먼저 비워야 원래 일지가 들어갈 자리가 반드시 생긴다(세션 원본은 안 바뀐 상태)
      for (const k of Object.keys(before).filter(k => k.endsWith('.bak'))) store.remove(k);
      for (const [k, v] of Object.entries(before)) if (v == null) store.remove(k); else store.set(k, v);
      return r;
    }
    // 설정의 고친 시각은 백업에 적힌 대로(없으면 가장 옛것) — 옛 백업이 다른 기기의 새 설정을 이기지 않게
    const settingsIn = Object.fromEntries(Object.entries(obj.settings ?? {}).filter(([k, v]) => !sharedCheck(k) || v == null || sharedCheck(k)(v)));
    putSettings(settingsIn, Object.fromEntries(Object.entries(isObj(obj.settingsAt) ? obj.settingsAt : {}).filter(([k, t]) => k in settingsIn && Number.isFinite(t))));
    fillReviews();
    store.remove('settingsOther');
    // 서버 기록을 처음부터 다시 받아 합치게 — 아니면 옛 백업이 서버의 새 기록을 덮는다
    imports++;
    store.remove('sync.state');
    return { ok: true, sessions: obj.sessions.length };
  }

  const rebuild = () => refreshCaches(sessions());

  fillReviews();

  const told = f => (...a) => { const r = f(...a); if (r.ok) onWrite(); return r; };
  return {
    sessions, days, day, progress, stats, settings, gifts, requests, answers, opinions, recipes, syncData, mergeIn, exportJson, rebuild, imports: () => imports,
    saveSession: told(saveSession), saveDay: told(saveDay), stampDay: told(stampDay), saveSettings: told(saveSettings), importJson: told(importJson),
    saveGift: told(saveGift), requestGift: told(requestGift), cancelRequest: told(cancelRequest), answerRequest: told(answerRequest),
    saveOpinion: told(saveOpinion), markOpinions: told(markOpinions), saveRecipe: told(saveRecipe),
  };
}
