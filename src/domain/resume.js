// 하던 운동 이어하기 — 설계 docs/specs/2027-01-01-menu-line-design.md 3-4. 기기 키 'run' = { date, plan, session, jumpStarted }

import { byId } from '../data/exercises.js';
import { stableJson } from './merge.js';
import { candidatesFor, contacts, summarize } from './planner.js';

const doneIds = (sessions, ok) => new Set(sessions.flatMap(s => (s.results ?? []).filter(ok).map(r => r.exerciseId)));

// 끊긴 점프 세트의 착지 수: 기록(contactLimit 계산)에 없다. run.cut = 앞서 덮어쓴 run 의 몫
export function cutContacts(run, date) {
  if (run?.date !== date) return 0;
  return run.plan.items.reduce((sum, item, i) => {
    const cut = (run.jumpStarted?.[i] ?? 0) - (run.session.results[i]?.setsDone ?? 0);
    return byId(item.exerciseId)?.category === 'jump' && cut > 0 ? sum + contacts([{ ...item, sets: cut }]) : sum;
  }, run.cut ?? 0);
}

// 끝난 run 에서 끊긴 착지 수만 남긴다(그날 한도용). 없으면 null
export function spentRun(run) {
  const cut = cutContacts(run, run.date);
  return cut ? { date: run.date, plan: { items: [] }, session: { ...run.session, results: [] }, jumpStarted: {}, cut } : null;
}

// '운동 시작': 오늘 다 한 본운동과 남은 횟수를 넘는 점프를 뺀다. 웜업·마무리는 그대로
export function startPlan(plan, sessions, run) {
  const done = doneIds(sessions.filter(s => s.date === plan.date), r => r.setsDone >= r.setsPlanned && r.setsDone > 0);
  let budget = (plan.contactLimit ?? Infinity) - cutContacts(run, plan.date);
  const items = plan.items.flatMap(item => {
    if (item.block !== 'main') return [item];
    if (done.has(item.exerciseId)) return [];
    const per = contacts([{ ...item, sets: 1 }]);
    if (!per) return [item];
    const sets = Math.min(item.sets, Math.floor(budget / per));
    if (sets <= 0) return [];
    budget -= sets * per;
    return [{ ...item, sets }];
  });
  return summarize({ ...plan, items });
}

// 이어하기: 지금 조건(plan)으로 못 하게 된 본운동과, 멈춘 뒤 '하나만 하기'로 한 운동은 뺀다
export function resumeLeft(run, plan, { settings = {}, sessions = [] } = {}) {
  const single = doneIds(sessions.filter(s => s.date === run.date && s.id !== run.session.id && s.source === 'single'), r => r.setsDone > 0);
  const usable = ex => candidatesFor(ex.category, { places: plan.places, quiet: plan.quiet, hidden: settings.hidden, gymJump: !!settings.gymJump, date: run.date }).includes(ex);
  return remaining(run, {
    contactLimit: plan.contactLimit,
    blocked: (ex, item) => (plan.noImpact && ex.impact) || (plan.noJump && ex.category === 'jump')
      || (item.block === 'main' && (single.has(ex.id) || !usable(ex))),
  });
}

export function remaining(run, { contactLimit = Infinity, blocked = () => false } = {}) {
  let budget = contactLimit - cutContacts(run, run.date); // 끊긴 점프 세트
  const items = [], map = [];
  run.plan.items.forEach((item, i) => {
    const ex = byId(item.exerciseId);
    if (!ex || blocked(ex, item)) return;
    // 점프는 끊긴 세트도 이미 뛴 것으로 친다
    const used = Math.max(run.session.results[i]?.setsDone ?? 0, ex.category === 'jump' ? run.jumpStarted?.[i] ?? 0 : 0);
    let sets = item.sets - used;
    const per = ex.impact ? (item.reps ?? 0) * ex.contactsPerRep : 0;
    if (per) {
      sets = Math.min(sets, Math.floor(budget / per));
      budget -= Math.max(0, sets) * per;
    }
    if (sets <= 0) return;
    items.push({ ...item, sets });
    map.push(i);
  });
  return items.length ? { items, map } : null;
}

export function mergeRun(run, results, map, speed = 1) {
  const merged = run.plan.items.map((item, i) => ({ exerciseId: item.exerciseId, setsDone: 0, setsPlanned: item.sets, activeSec: 0, ...run.session.results[i] }));
  results.forEach((r, n) => {
    const m = merged[map[n]];
    m.setsDone += r.setsDone;
    m.activeSec += Math.round(r.activeSec);
  });
  const added = results.reduce((sum, r) => sum + r.activeSec, 0) / speed;
  return { ...run.session, results: merged, activeSec: (run.session.activeSec ?? 0) + Math.round(added) };
}

export function keepMarks(saved, next) {
  const out = { ...next };
  for (const k of ['evaluation', 'stamp', 'sticker', 'journalChecked'])
    if ((out[k] == null || out[k] === false) && saved?.[k] != null) out[k] = saved[k];
  return out;
}

// 적어 둔 run 을 기록에 저장. 실패하면 run 을 남겨 다음에 다시 한다
export function settleRun(local, repo, today) {
  const run = local.get('run');
  if (!run) return { ok: true };
  if (run.session.results.some(r => r.setsDone > 0)) {
    const saved = repo.sessions().find(s => s.id === run.session.id);
    if (!saved || stableJson(saved.results) !== stableJson(run.session.results)) {
      const r = repo.saveSession(keepMarks(saved, run.session));
      if (!r.ok) return r;
    }
  }
  if (run.date !== today) local.remove('run');
  return { ok: true };
}
