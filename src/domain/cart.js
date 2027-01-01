// 오늘의 메뉴 장바구니 편집 — 설계 §4.2. 순수 함수: 새 plan 을 돌려준다.

import { fridayJumps } from '../data/level2.js';
import { byId } from '../data/exercises.js';
import { makeItem, summarize, contacts, candidatesFor, CONTACT_LIMIT } from './planner.js';

export const MAX_MAIN = 14;
export const MAX_TOTAL_SEC = 50 * 60;

const copy = plan => ({ ...plan, slots: plan.slots.map(s => ({ ...s })), items: plan.items.map(i => ({ ...i })) });
const mains = plan => plan.items.filter(i => i.block === 'main');

// 블록 카드용: 블록 k 의 본운동과 plan.items 안 위치
export const blockItems = (plan, k) => plan.items.flatMap((item, idx) => (item.block === 'main' && item.slot === k ? [{ item, idx }] : []));

export function removeItem(plan, index) {
  const it = plan.items[index];
  if (!it || it.block !== 'main') return { plan, error: 'fixed' };
  if (mains(plan).length <= 1) return { plan, error: 'last' };
  const next = copy(plan);
  next.items.splice(index, 1);
  return { plan: summarize(next), removedId: it.exerciseId };
}

// 담기·바꾸기 공통: rest = 함께 남을 항목들(겹침·착지를 이것으로 센다)
function blocked(plan, rest, ex) {
  if (!ex || !['jump', 'spin', 'balance', 'flex'].includes(ex.category)) return 'unknown';
  if (rest.filter(i => i.block === 'main').length >= MAX_MAIN) return 'full';
  if (rest.some(i => i.exerciseId === ex.id)) return 'duplicate';

  if (ex.from > plan.date) return 'notYet';
  if ((plan.noImpact && ex.impact) || (plan.noJump && ex.category === 'jump')) return 'noImpact';
  if (plan.jumpTable && ex.category === 'jump' && ex.impact && !plan.jumpTable.includes(ex.id)) return 'notInTable';
}

// 착지 상한을 넘으면 error
function buildItem(plan, rest, ex, slot, progress) {
  const item = makeItem(ex, { block: 'main', slot, level: progress?.levels?.[ex.id] ?? 1, source: 'added', mode: plan.mode, progress });
  if (plan.slots[slot]?.once) item.sets = 1; // 런스루는 한 번만
  const row = plan.jumpTable && fridayJumps(plan.date).find(r => r.id === ex.id);
  if (row) Object.assign(item, { sets: row.sets, reps: row.reps });
  const limit = plan.contactLimit ?? CONTACT_LIMIT;
  // 줄 전체는 하루 한도, 아직 안 한 것은 남은 횟수 안에서 (오늘 한 것은 남은 횟수에서 이미 빠짐)
  const done = new Set(plan.done);
  const over = () => {
    const all = [...rest, item];
    return contacts([item]) > 0 && (contacts(all) > (plan.dayContacts ?? limit) || contacts(all.filter(i => !done.has(i.exerciseId))) > limit);
  };
  // 절반 주 등: 표 점프를 다시 담을 때 상한에 맞게 세트를 줄임
  while (row && item.sets > 1 && over()) item.sets--;
  return over() ? { error: 'contacts' } : { item };
}

export function addItem(plan, exerciseId, { progress } = {}) {
  const ex = byId(exerciseId);
  const why = blocked(plan, plan.items, ex);
  if (why) return { plan, error: why };

  const next = copy(plan);
  let slot = next.slots.findIndex(s => s.category === ex.category);
  if (slot < 0) {
    next.slots.push({ category: ex.category, focus: false });
    slot = next.slots.length - 1;
  }
  const { item, error } = buildItem(next, next.items, ex, slot, progress);
  if (error) return { plan, error };

  const lastInSlot = next.items.findLastIndex(i => i.block === 'main' && i.slot === slot);
  const lastMain = next.items.findLastIndex(i => i.block === 'main');
  next.items.splice((lastInSlot >= 0 ? lastInSlot : lastMain) + 1, 0, item);
  return { plan: summarize(next) };
}

export function swapItem(plan, index, exerciseId, { progress } = {}) {
  const old = plan.items[index];
  if (!old || old.block !== 'main') return { plan, error: 'fixed' };
  const ex = byId(exerciseId);
  const rest = plan.items.filter((_, i) => i !== index);
  const why = blocked(plan, rest, ex);
  if (why) return { plan, error: why };
  const only = plan.slots[old.slot]?.only;
  if (ex.category !== byId(old.exerciseId).category || (only && !only.includes(ex.id))) return { plan, error: 'notInSlot' };
  const { item, error } = buildItem(plan, rest, ex, old.slot, progress);
  if (error) return { plan, error };

  const next = copy(plan);
  next.items[index] = item;
  summarize(next);
  // 이미 한도를 넘던 계획은 더 늘지만 않으면 됨
  if (next.totalSec > Math.max(plan.capSec ?? Infinity, plan.totalSec)) return { plan, error: 'time' };
  return { plan: next };
}

// args = main.js planArgs()
export function swapChoices(plan, index, { places, settings = {}, progress } = {}) {
  const old = plan.items[index];
  if (!old || old.block !== 'main') return [];
  return candidatesFor(byId(old.exerciseId).category, { places, quiet: plan.quiet, hidden: settings.hidden, gymJump: !!settings.gymJump, date: plan.date })
    .filter(ex => ex.id !== old.exerciseId && !swapItem(plan, index, ex.id, { progress }).error);
}

export function moveItem(plan, from, to) {
  const a = plan.items[from], b = plan.items[to];
  if (!a || !b || a.block !== 'main' || b.block !== 'main') return { plan, error: 'fixed' };
  const next = copy(plan);
  const [moved] = next.items.splice(from, 1);
  moved.slot = b.slot; // 다른 블록으로 옮기면 그 블록 소속
  next.items.splice(to, 0, moved);
  return { plan: summarize(next) };
}

// "세트를 줄일까?" 원터치: 세트 많은 것부터 1씩, 그래도 넘치면 직접 담은 것부터 빼기
export function trimToFit(plan, limit = MAX_TOTAL_SEC) {
  let next = summarize(copy(plan));
  for (let guard = 0; guard < 100 && next.totalSec > limit; guard++) {
    const m = mains(next).filter(i => i.sets > 1).sort((a, b) => b.sets - a.sets);
    if (m.length) {
      m[0].sets -= 1;
      next = summarize(next);
      continue;
    }
    const idx = next.items.findLastIndex(i => i.block === 'main' && i.source === 'added');
    const any = idx >= 0 ? idx : next.items.findLastIndex(i => i.block === 'main');
    if (mains(next).length <= 1) break;
    next.items.splice(any, 1);
    next = summarize(next);
  }
  return next;
}
