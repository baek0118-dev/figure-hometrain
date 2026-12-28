// AI 다음 운동 추천 흐름 — 설계 §10.3·10.5.
// 평가 끝 → (온라인) 바로 요청 / (오프라인·일시 오류) 대기열 → 다음에 앱 열 때 처리.
// AI 답(원본)은 날짜별로 저장하고, 메뉴에서 쓸 때마다 그때의 장소·소음·기록으로 안전 검사(guard)를 다시 한다.

import { buildRulePlan } from '../domain/planner.js';
import { guardAiPlan } from '../domain/guard.js';
import { addDays, daysBetween } from '../domain/dates.js';
import { SCHEDULE_FROM } from '../domain/schedule.js';
import { buildCoachInput, buildCoachRequest } from './coach.js';

const PLANS_KEY = 'ai.plans';
const KEEP_DAYS = 14;
const RETRY = new Set(['offline', 'rate', 'server']);

export function createCoachFlow({ ai, repo, local }) {
  const plans = () => local.get(PLANS_KEY, {});

  function save(forDate, data, sessionId) {
    const all = plans();
    for (const d of Object.keys(all)) if (daysBetween(d, forDate) > KEEP_DAYS) delete all[d];
    all[forDate] = { data, sessionId, at: Date.now() };
    local.set(PLANS_KEY, all);
  }

  // 요청은 처리할 때 최신 기록으로 만든다 (대기열엔 세션 id 만)
  function paramsFor(sessionId, from = '') { // from: 이 날보다 앞은 추천받지 않음(지금 물어보기)
    // 대기 목록에는 옛 번호(S-날짜-순서)가 남아 있을 수 있다 — 지금은 뒤에 시작 시각이 붙는다(storage/repo.js)
    const session = repo.sessions().find(s => s.id === sessionId || s.id.startsWith(`${sessionId}-`));
    if (!session) return null;
    const settings = repo.settings();
    const history = repo.sessions();
    const progress = repo.progress();
    const places = session.places ?? settings.places;
    const quiet = !!session.quiet;
    const ruleFor = date => buildRulePlan({ date, places, quiet, history, progress, settings });
    const noMenu = plan => !!plan.fullRest || !!plan.light;
    // 다음 운동 날의 추천을 받는다. 새 요일표에선 훈련 날이 이어지지 않아서 쉬는 날·얼음 타는 날을 건너뜀.
    let forDate = addDays(session.date, 1);
    if (forDate < from) forDate = from;
    let rulePlan = ruleFor(forDate);
    for (let n = 1; n < 7 && (from || forDate >= SCHEDULE_FROM) && noMenu(rulePlan); n++) {
      forDate = addDays(forDate, 1);
      rulePlan = ruleFor(forDate);
    }
    const input = buildCoachInput({
      forDate, places, quiet, history, progress, rulePlan,
      examDate: settings.examDate, parentNote: settings.parentNote,
    });
    return { forDate, restDay: noMenu(rulePlan), params: buildCoachRequest(input) };
  }

  async function afterSession(session) {
    const p = paramsFor(session.id);
    if (!p) return { status: 'failed', error: 'nosession' };
    if (p.restDay) return { status: 'restDay' }; // 2026-12-31 까지: 다음 날이 일요일이면 요청 안 함
    // 얼음 탄 뒤 스트레칭만 한 기록으로는 이미 받은 추천을 다시 사지 않음
    if (saved(p.forDate) && !(session.planned ?? []).some(i => i.block === 'main')) return { status: 'saved', forDate: p.forDate };
    const r = await ai.call(p.params);
    if (r.ok) { save(p.forDate, r.data, session.id); return { status: 'saved', forDate: p.forDate }; }
    if (r.error === 'nokey') return { status: 'nokey' };
    if (RETRY.has(r.error)) { ai.enqueue({ kind: 'coach', id: session.id }); return { status: 'queued', error: r.error }; }
    return { status: 'failed', error: r.error };
  }

  // 설정의 '코치에게 지금 물어보기': 마지막 본운동 기록으로 오늘부터 다음 운동 날의 추천을 다시 받는다. 실패는 바로 보여 주므로 대기열에 안 넣음
  async function askNow(today) {
    const last = repo.sessions().filter(s => (s.planned ?? []).some(i => i.block === 'main'))
      .sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    if (!last) return { status: 'failed', error: 'nosession' };
    const p = paramsFor(last.id, today);
    if (p.restDay) return { status: 'restDay' };
    const r = await ai.call(p.params);
    if (!r.ok) return { status: r.error === 'nokey' ? 'nokey' : 'failed', error: r.error };
    save(p.forDate, r.data, last.id);
    return { status: 'saved', forDate: p.forDate };
  }

  async function drain() {
    await ai.drain(async (job, result) => {
      if (!result.ok) return;
      const p = paramsFor(job.id);
      if (p) save(p.forDate, result.data, job.id);
    }, job => paramsFor(job.id)?.params ?? {});
  }

  const saved = date => plans()[date] ?? null;

  // 메뉴용: 저장된 AI 답 → 지금 조건으로 안전 검사 → 통과하면 플랜, 아니면 null(규칙 추천)
  function planFor(ctx) {
    const s = saved(ctx.date);
    if (!s) return null;
    const g = guardAiPlan(s.data, ctx);
    if (g.rejected) return null;
    g.plan.aiFixes = g.fixes;
    return g.plan;
  }

  return { afterSession, askNow, drain, saved, planFor };
}
