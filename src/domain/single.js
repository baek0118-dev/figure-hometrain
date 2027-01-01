// 하나씩 골라 하는 운동 — 묶음, 오늘의 추천 카드, 운동 하나짜리 plan. 순수 함수.
// 설계 docs/plans/2026-12-30-pick-one-plan.md

import { EXERCISES, byId } from '../data/exercises.js';
import { buildRulePlan, candidatesFor, makeItem, summarize } from './planner.js';
import { addItem } from './cart.js';
import { daysBetween } from './dates.js';

// id 는 동작의 category 와 같다. carParked 만 car 가운데 주차한 뒤에 하는 것
export const GROUPS = [
  { id: 'warmup', name: '훈련 전 몸풀기' },
  { id: 'jump', name: '점프' },
  { id: 'spin', name: '스핀과 몸통 힘' },
  { id: 'balance', name: '균형' },
  { id: 'flex', name: '유연성' },
  { id: 'chair', name: '집 의자에 앉아서' },
  { id: 'car', name: '차 안 회복 · 벨트 매고' },
  { id: 'carParked', name: '차 안 회복 · 주차하고' },
];
const REST_GROUPS = ['flex', 'car', 'carParked'];
const ICE_GROUPS = ['warmup', 'balance', 'flex', 'car', 'carParked'];
const WARM = ['W01', 'W04'];             // 점프 앞 짧은 몸풀기: 어느 장소에서나 됨
const WARM_KINDS = 2, WARM_MS = 60 * 60 * 1000;
const MIN_SEC = 170, MAX_SEC = 300, MAX_SETS = 5;
const MIN_CARDS = 4;

// 몸 상태·요일 규칙은 긴 메뉴와 같은 것을 쓴다
function baseOf(args) {
  const plan = buildRulePlan({ ...args, restStretch: false, maxTotalSec: null, variant: null });
  return plan.restDay || plan.iceDay || plan.tooLate ? { ...plan, noImpact: true, noJump: true } : plan;
}

const didIds = s => (s.results ?? []).filter(r => r.setsDone > 0).map(r => r.exerciseId);

// 평가는 하루 한 번: 그날 마지막 기록에. 이미 평가했으면 null
export function toEvaluate(history, date) {
  const day = history.filter(s => s.date === date);
  return day.some(s => s.evaluation) ? null : day.reduce((a, b) => (a && (a.startedAt ?? 0) > (b.startedAt ?? 0) ? a : b), null);
}

// 하나짜리에서 고른 동작(맨 끝, 앞은 몸풀기)을 한 세트라도 했나
export const didTarget = s => didIds(s).includes(s.planned?.at(-1)?.exerciseId);

export function doneCount(history, date) {
  return history.filter(s => s.date === date).reduce((n, s) => {
    if (s.source === 'single') return n + (didTarget(s) ? 1 : 0);
    const main = new Set((s.planned ?? []).filter(i => i.block === 'main').map(i => i.exerciseId));
    return n + didIds(s).filter(id => main.has(id)).length;
  }, 0);
}

function isWarm(history, now) {
  const recent = history.filter(s => s.endedAt && now - s.endedAt >= 0 && now - s.endedAt < WARM_MS);
  return new Set(recent.flatMap(didIds).filter(id => byId(id)?.category === 'warmup')).size >= WARM_KINDS;
}

function planFrom(base, args, id) {
  const { history = [], progress, now = Date.now() } = args;
  const ex = byId(id);
  if (!ex) return { error: 'unknown' };
  // 하나짜리는 남은 횟수만 (끊긴 점프 세트도 뺀다)
  const empty = { ...base, items: [], slots: [], source: 'single', removed: [], fullRest: false, stretchOnly: false, notes: [],
    contactLimit: Math.max(0, base.contactLimit - (args.cutContacts ?? 0)), dayContacts: undefined, done: [] };
  let plan;
  if (['warmup', 'car', 'chair', 'cooldown'].includes(ex.category)) {
    const block = ex.category === 'warmup' ? 'warmup' : 'cooldown';
    plan = summarize({ ...empty, items: [makeItem(ex, { block, level: progress?.levels?.[id] ?? 1 })] });
  } else {
    const r = addItem(empty, id, { progress });
    if (r.error) return { error: r.error };
    plan = r.plan;
  }
  const [item] = plan.items;
  if (ex.impact || ex.category === 'jump') {
    if (!isWarm(history, now)) plan.items.unshift(...WARM.map(w => makeItem(byId(w), { block: 'warmup' })));
  } else if (base.mode !== 'recovery') {
    while (plan.totalSec < MIN_SEC && item.sets < MAX_SETS) {
      item.sets++;
      if (summarize(plan).totalSec > MAX_SEC) { item.sets--; break; }
    }
  }
  // 레벨이 올라 길어진 동작은 세트를 덜어 5분 안으로
  while (summarize(plan).totalSec > MAX_SEC && plan.items.at(-1).sets > 1) plan.items.at(-1).sets--;
  return { plan: summarize(plan) };
}

export const singlePlan = (args, id) => planFrom(baseOf(args), args, id);

// 늦은 밤·스트레칭만 하는 때는 차 안 회복과 줄에 선 스트레칭만 (singlePlan 은 시각을 안 본다)
export const lateBlocked = (plan, id) => Boolean(plan.tooLate || plan.stretchOnly) && byId(id)?.category !== 'car' && !plan.items.some(i => i.exerciseId === id);

export function buildSingles(args) {
  const { date, places = ['home'], quiet = false, history = [], settings = {} } = args;
  const hidden = settings.hidden ?? [];
  const base = baseOf(args);
  const doneToday = new Set(history.filter(s => s.date === date).flatMap(didIds));
  const last = {}; // 오늘 전 마지막으로 한 날. 오늘 한 것은 빼야 카드가 하루 안에서 안 바뀐다
  for (const s of history) if (s.date < date) for (const id of didIds(s)) if (!(last[id] > s.date)) last[id] = s.date;

  const show = base.restDay ? REST_GROUPS : base.iceDay ? ICE_GROUPS : GROUPS.map(g => g.id);
  const groups = GROUPS.filter(g => show.includes(g.id)).map(g => {
    const list = g.id.startsWith('car') ? EXERCISES.filter(e => e.category === 'car' && !!e.parked === (g.id === 'carParked') && !hidden.includes(e.id))
      : candidatesFor(g.id, { places, quiet, hidden, gymJump: !!settings.gymJump, date });
    const items = list.flatMap(ex => {
      const { plan, error } = planFrom(base, args, ex.id);
      if (error && error !== 'contacts') return [];
      return [{ id: ex.id, name: ex.name, group: g.id, min: plan ? Math.max(1, Math.round(plan.totalSec / 60)) : null,
        impact: !!ex.impact, done: doneToday.has(ex.id), full: !!error }];
    });
    return { ...g, items };
  }).filter(g => g.items.length);

  // 오래 안 한 앞 절반에서 날짜로 돌아가며 하나: 아무것도 안 한 다음 날도 카드가 바뀐다
  const dayNo = daysBetween('2026-01-01', date);
  const pickFrom = (g, shift) => {
    const old = [...g.items].sort((a, b) => (last[a.id] ?? '').localeCompare(last[b.id] ?? ''));
    const pool = old.slice(0, Math.max(3, Math.ceil(old.length / 2)));
    return pool[(dayNo + shift) % pool.length];
  };
  const cards = groups.map(g => pickFrom(g, 0));
  for (let shift = 1; shift < 3 && cards.length < MIN_CARDS; shift++)
    for (const g of groups) {
      const c = pickFrom(g, shift);
      if (cards.length < MIN_CARDS && !cards.includes(c)) cards.push(c);
    }
  return { groups, cards: cards.slice(0, 5) };
}
