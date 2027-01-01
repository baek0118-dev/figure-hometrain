// 나만의 레시피 — 설계 2026-12-29 §6. 레시피는 본운동 순서만 갖고, 세트·몸풀기·마무리는 그날 규칙을 따른다.

import { byId } from '../data/exercises.js';
import { addItem, MAX_MAIN, MAX_TOTAL_SEC } from './cart.js';
import { candidatesFor, summarize } from './planner.js';
import { CATEGORIES } from './validate.js';

export const RECIPE_MAX = MAX_MAIN;
export const RECIPE_NAME_MAX = 20;

const isMain = id => CATEGORIES.includes(byId(id)?.category);
export const recipeItems = ids => [...new Set(ids)].filter(isMain).slice(0, RECIPE_MAX);

export const liveRecipes = recipes => recipes.filter(r => !r.off).sort((a, b) => a.createdAt - b.createdAt);

export function recipeName(name, recipes) {
  const typed = [...name.trim()].slice(0, RECIPE_NAME_MAX).join('').trim();
  if (typed) return typed;
  const used = new Set(liveRecipes(recipes).map(r => r.name));
  let n = 1;
  while (used.has(`내 레시피 ${n}`)) n++;
  return `내 레시피 ${n}`;
}

// 본운동을 레시피 순서대로 놓고, 이어진 같은 종류끼리 블록으로 묶는다
function assemble(base, main) {
  const focus = base.slots.find(s => s.focus)?.category;
  const slots = [];
  const items = main.map(item => {
    const { category } = byId(item.exerciseId);
    if (slots.at(-1)?.category !== category) slots.push({ category, focus: category === focus });
    return { ...item, slot: slots.length - 1 };
  });
  const rest = base.items.filter(i => i.block !== 'main').map(i => ({ ...i }));
  const at = rest.findIndex(i => i.block === 'cooldown');
  rest.splice(at < 0 ? rest.length : at, 0, ...items);
  return summarize({ ...base, slots, items: rest });
}

export function applyRecipe(base, recipe, { settings = {}, progress, lineProgress } = {}) {
  if (!base.slots.length) return { plan: null, skipped: [] };
  const usable = new Set(CATEGORIES.flatMap(c => candidatesFor(c, {
    places: base.places, quiet: base.quiet, hidden: settings.hidden, gymJump: !!settings.gymJump, date: base.date,
  })).map(ex => ex.id));
  const once = new Set(base.items.filter(i => i.block === 'main' && base.slots[i.slot]?.once).map(i => i.exerciseId));
  const skipped = [];
  // 줄은 하루 한도로 (planner 와 같이). 남은 횟수는 '시작' 때 거른다
  const room = { ...base, contactLimit: base.dayContacts ?? base.contactLimit, done: [] };
  let plan = assemble(room, []), main = [];
  for (const [n, id] of recipe.items.entries()) {
    if (!usable.has(id)) { skipped.push({ id, reason: 'cannot' }); continue; }
    const added = addItem(plan, id, { progress: lineProgress ?? progress });
    if (added.error) { skipped.push({ id, reason: added.error === 'noImpact' ? 'noImpact' : 'cannot' }); continue; }
    const item = added.plan.items.find(i => i.block === 'main' && i.exerciseId === id);
    if (once.has(id)) item.sets = 1; // 런스루는 한 번만
    const next = assemble(room, [...main, item]);
    if (next.mainSec > base.mainRange[1] || next.totalSec > MAX_TOTAL_SEC) {
      skipped.push(...recipe.items.slice(n).map(x => ({ id: x, reason: 'time' })));
      break;
    }
    main = [...main, item];
    plan = next;
  }
  return { plan: main.length ? { ...plan, contactLimit: base.contactLimit, done: base.done } : null, skipped };
}

export function skippedText(skipped) {
  if (!skipped.length) return '';
  if (skipped.every(s => s.reason === 'time')) return `오늘은 시간이 짧아서 ${skipped.length}개를 뺐어.`;
  return skipped.every(s => s.reason === 'noImpact')
    ? `오늘은 점프를 쉬는 날이라 ${skipped.length}개를 뺐어.`
    : `오늘 할 수 없는 동작 ${skipped.length}개를 뺐어.`;
}

// 고른 카드가 레시피면 { name, plan, note }. 추천 카드·치운 레시피·고를 것이 없는 날(쉬는 날 등)은 null
export function recipePick(base, pickId, recipes, opts) {
  const r = pickId?.startsWith('recipe-') && liveRecipes(recipes).find(x => `recipe-${x.id}` === pickId);
  if (!r || !base.slots.length) return null;
  const { plan, skipped } = applyRecipe(base, r, opts);
  return { name: r.name, plan, note: plan ? skippedText(skipped) : `"${r.name}" 레시피는 오늘 할 수 없어. 추천 운동을 해 볼까?` };
}
