// 그날 바꾼 운동 — 이 기기에만. 자리는 번호가 아니라 원래 있던 운동으로 찾는다.

import { swapItem, swapChoices } from './cart.js';
import { summarize } from './planner.js';

export function loadSwaps(local, date) {
  const saved = local.get('swaps');
  return saved?.date === date ? saved.list : [];
}

export function saveSwap(local, date, from, to) {
  let list = loadSwaps(local, date);
  const prev = list.find(s => s.to === from);
  const origin = prev?.from ?? from; // A→B 뒤 B→C 는 A→C 하나
  list = list.filter(s => s !== prev && s.from !== origin);
  if (origin !== to) list.push({ from: origin, to });
  local.set('swaps', { date, list });
}

export function applySwaps(plan, swaps, args) {
  let pending = swaps
    .map(s => ({ ...s, idx: plan.items.findIndex(i => i.block === 'main' && i.exerciseId === s.from) }))
    .filter(s => s.idx >= 0);
  let next = plan;
  for (let moved = true; moved;) {
    moved = false;
    pending = pending.filter(s => {
      if (!swapChoices(next, s.idx, args).some(ex => ex.id === s.to)) return true;
      next = swapItem(next, s.idx, s.to, { progress: args.progress }).plan;
      moved = true;
      return false;
    });
  }
  // 남은 것이 서로 맞바꾼 것뿐이면 하나씩은 '이미 있음'에 걸리므로 한꺼번에 옮긴다
  const froms = new Map(pending.map(s => [s.from, s.idx]));
  const fits = s => {
    const slot = next.slots[next.items[s.idx].slot];
    const other = next.items[froms.get(s.to)];
    return other && other.category === next.items[s.idx].category && (!slot.only || slot.only.includes(s.to));
  };
  if (pending.length && pending.every(fits)) {
    const items = next.items.map(i => ({ ...i }));
    for (const s of pending) items[s.idx] = { ...next.items[froms.get(s.to)], slot: next.items[s.idx].slot };
    next = summarize({ ...next, items });
  }
  return next;
}
