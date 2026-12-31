// 플랜 → 단계(step) 목록, 시간 추정 — 설계 §5.1, §6.
// step = { kind: 'prep'|'work'|'switch'|'rest', exerciseId, block, itemIndex, set, sets, side, durationSec, reps }
//  - reps 동작의 work 는 durationSec=null (NEXT 로 끝냄), 시간 추정은 reps × secPerRep.

import { byId } from '../data/exercises.js';

const SWITCH_SEC = 5;
// 늘이기는 자세를 풀고 다시 잡아야 해서 더 길게 (아이 의견)
const STRETCH_SWITCH_SEC = 10;
const DEFAULT_SEC_PER_REP = 3;
export const PREP_SEC = { first: 30, fixed: 5, slotFirst: 15, slotNext: 10 };

export function compileItem(item, { prepSec, itemIndex = 0 } = {}) {
  const ex = byId(item.exerciseId);
  const base = { exerciseId: item.exerciseId, block: item.block, itemIndex, sets: item.sets };
  const isReps = ex?.mode === 'reps';
  const work = side => ({
    ...base, kind: 'work', side,
    durationSec: isReps ? null : item.workSec,
    ...(isReps ? { reps: item.reps } : {}),
  });

  const steps = [{ ...base, kind: 'prep', set: 1, side: null, durationSec: prepSec }];
  for (let set = 1; set <= item.sets; set++) {
    if (ex?.perSide) {
      steps.push({ ...work('L'), set });
      steps.push({ ...base, kind: 'switch', set, side: null, durationSec: ['flex', 'cooldown'].includes(ex.category) ? STRETCH_SWITCH_SEC : SWITCH_SEC });
      steps.push({ ...work('R'), set });
    } else {
      steps.push({ ...work(null), set });
    }
    if (set < item.sets && item.restSec > 0) {
      steps.push({ ...base, kind: 'rest', set, side: null, durationSec: item.restSec });
    }
  }
  return steps;
}

function defaultPrep(items, i) {
  const item = items[i];
  if (item.block !== 'main') return PREP_SEC.fixed;
  const prev = items[i - 1];
  return prev && prev.block === 'main' && prev.slot === item.slot ? PREP_SEC.slotNext : PREP_SEC.slotFirst;
}

const AFTER_REST_SEC = 15;

export function compileSession(items) {
  return items.flatMap((item, i) => {
    const steps = compileItem(item, { prepSec: i === 0 ? PREP_SEC.first : item.prepSec ?? defaultPrep(items, i), itemIndex: i });
    const prev = items[i - 1];
    if (!prev) return steps;
    // 동작 사이는 앞 동작의 쉬기 + 다음 동작의 준비를 한 번에(횟수 동작은 스스로 끝내서 준비만). 보이는 건 다음 동작
    const rest = byId(prev.exerciseId)?.mode === 'reps' ? 0 : prev.restSec || AFTER_REST_SEC;
    return [{ ...steps[0], kind: 'rest', between: true, durationSec: steps[0].durationSec + rest }, ...steps.slice(1)];
  });
}

// 이미 한 운동 1세트만 더: 짧은 준비 + 첫 세트
export function oneMoreSet(steps, itemIndex) {
  const set = steps.filter(s => s.itemIndex === itemIndex && s.set === 1 && !s.again && (s.kind === 'work' || s.kind === 'switch'));
  const { reps, ...first } = set[0];
  return [{ ...first, kind: 'prep', side: null, durationSec: PREP_SEC.slotNext }, ...set].map(s => ({ ...s, sets: 1, again: true }));
}

export function stepSec(step) {
  if (step.durationSec != null) return step.durationSec;
  const per = byId(step.exerciseId)?.secPerRep ?? DEFAULT_SEC_PER_REP;
  return (step.reps ?? 0) * per;
}

export const estimateSec = steps => steps.reduce((s, st) => s + stepSec(st), 0);

// 지금 보여 줄 쪽('L'|'R'|null): 준비·쉬기·반대쪽으로 넘어가는 동안에는 곧 할 쪽
export function sideNow(steps, i) {
  const now = steps[i];
  for (let k = i; now && k < steps.length && steps[k].itemIndex === now.itemIndex; k++) if (steps[k].side) return steps[k].side;
  return null;
}
