// 오늘의 추천 카드: 규칙 메뉴(또는 AI 추천)와 그 변형 두 가지. 변형도 buildRulePlan 이 짜서 안전 규칙이 같음
import { buildRulePlan } from './planner.js';
import { stableJson } from './merge.js';
import { recipePick } from './recipes.js';

const TITLE = { jump: '점프 연습하는 날', spin: '몸통 힘 기르는 날', balance: '균형 잡는 날', flex: '유연하게 늘리는 날' };
const LIGHT_SEC = 15 * 60;
const focusOf = plan => (plan.slots.find(s => s.focus) ?? plan.slots[0])?.category;
const mainKey = plan => plan.items.filter(i => i.block === 'main').map(i => i.exerciseId).sort().join();

// 고를 것이 없는 날(쉬는 날·얼음 날·스트레칭만)은 []
export function buildPicks(args, base = buildRulePlan(args), ai = null) {
  if (!mainKey(base)) return [];
  const other = focusOf(base) === 'balance' ? 'spin' : 'balance';
  const all = [
    { id: 'base', title: ai ? 'AI 코치 추천' : TITLE[focusOf(base)], plan: ai ?? base },
    { id: other, title: TITLE[other], plan: buildRulePlan({ ...args, variant: other }) },
    { id: 'light', title: '가볍게 하는 날', plan: buildRulePlan({ ...args, variant: 'light', maxTotalSec: Math.min(args.maxTotalSec ?? Infinity, LIGHT_SEC) }) },
  ];
  const keys = all.map(p => mainKey(p.plan));
  const picks = all.filter((p, k) => keys[k] && keys.indexOf(keys[k]) === k);
  return picks.length > 1 ? picks : [];
}

// prev = 지금 고른 카드 { id, source, plan, removed }. 카드 내용이 그대로면 아이가 바꾼 메뉴를 지킴
export function choosePick(picks, prev = {}) {
  const card = picks.find(p => p.id === prev.id) ?? picks[0];
  // 남은 횟수·한 운동은 운동하면 바뀐다 — 비교에서 빼야 아이가 바꾼 순서가 남는다
  const { contactLimit, done, ...shape } = card.plan;
  const source = stableJson(shape);
  const same = card.id === prev.id && source === prev.source;
  const stale = same && (prev.plan.contactLimit !== contactLimit || String(prev.plan.done) !== String(done));
  return { id: card.id, source, plan: !same ? card.plan : stale ? { ...prev.plan, contactLimit, done } : prev.plan, removed: same ? prev.removed : [] };
}

// 첫 화면에 보일 오늘 메뉴. now = 지금 { pick, plan, removed }. 레시피를 못 하는 날은 추천으로 돌아감
export function todayMenu(args, base, aiPlan, recipes, now) {
  const picks = buildPicks(args, base, aiPlan);
  const r = recipePick(base, now.pick?.id, recipes, args);
  const cards = r?.plan ? [{ id: now.pick.id, plan: r.plan }] : picks.length ? picks : [{ id: 'base', plan: aiPlan ?? base }];
  const { id, source, plan, removed } = choosePick(cards, { ...now.pick, plan: now.plan, removed: now.removed });
  return { picks, pick: { id, source }, plan, removed, recipeName: r?.plan ? r.name : null, recipeNote: r?.note || null };
}
