// 다음 주 계획(장소)과 일요일 점검 — docs/plans/2026-12-27-week-plan-plan.md
// 점검 글(아픈 곳·잘된 것·안 된 것·행사)은 가족 서버와 백업에 둔다(repo.js review-월요일). AI 요청(ai/flow.js)에는 안 넣는다.
import { addDays } from './dates.js';
import { dayPlan, NO_IMPACT_DATES } from './schedule.js';
import { templateFor } from './planner.js';
import { weeklyLoad, weekStartOf, typedIce } from './load.js';

export const VOLUMES = ['noJump', 'half', 'same', 'up'];
export const VOLUME_KO = { noJump: '지상 점프 빼기', half: '절반', same: '같은 계획', up: '계획대로 이어 가기' };

// 표의 위에서부터 처음 맞는 것 (교과 §5)
export function suggestVolume({ pain = '', tired = 0, totalHours = 0, growthSpurt = false, done = 0, planned = 0 }) {
  if (String(pain).trim()) return { volume: 'noJump', why: '아픈 곳이 있음' };
  if (tired >= 4) return { volume: 'half', why: '많이 피곤함' };
  if (totalHours > 10) return { volume: 'half', why: '한 주 10시간을 넘음' };
  if (growthSpurt) return { volume: 'half', why: '키 크는 시기' };
  if (planned > 0 && done < planned / 2) return { volume: 'same', why: '이번 주 계획이 절반 넘게 남음' };
  return { volume: 'up', why: '계획대로 함' };
}

// 그 주(월~일)의 앱 운동이 있는 날
export const trainDays = (weekStart, settings = {}) =>
  Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter(d => dayOf(d, settings)?.kind === 'train');

// 새 요일표(2027-01-01~)가 없는 날은 옛 요일표(planner templateFor)
function dayOf(date, settings) {
  const d = dayPlan(date, settings);
  if (d) return d;
  const t = templateFor(date);
  return { kind: t.rest ? 'rest' : 'train', slots: t.slots };
}

const round1 = n => Math.round(n * 10) / 10;

// 점검 1번 미리 채우기: 기록에서 그 주 빙상·지상 시간, 운동 날 수
export function reviewPrefill({ date, sessions = [], settings = {}, days = {} }) {
  const ws = weekStartOf(date);
  const end = addDays(ws, 6);
  const load = weeklyLoad({ date: end, sessions, settings, days });
  const planned = trainDays(ws, settings);
  const doneDates = new Set(sessions.filter(s => s.date >= ws && s.date <= end).map(s => s.date));
  return { groundHours: round1(load.appHours), iceHours: round1(load.iceHours), planned: planned.length, done: planned.filter(d => doneDates.has(d)).length };
}

const OUTDOOR = ['park', 'playground'];
const usualPlace = (date, settings) => !NO_IMPACT_DATES.includes(date) && (dayOf(date, settings)?.slots ?? []).some(s => s.category === 'jump' && !s.only) ? 'playground' : 'home'; // 런스루(only)는 집
const altPlace = settings => (settings.gymJump ? 'gym' : 'home');

// 날씨를 본 추천. 밖으로 정했는데 날씨가 궂으면 실내(alt)로, 원래 바라던 곳은 want 에 남김.
export function recommendPlace(date, settings = {}, verdict = null) {
  const want = usualPlace(date, settings);
  const alt = OUTDOOR.includes(want) ? altPlace(settings) : want;
  if (OUTDOOR.includes(want) && verdict?.bad) return { place: alt, alt, by: 'auto', bad: verdict.reasons, want };
  return { place: want, alt, by: 'auto', bad: null };
}

// 새 예보가 없으면 전에 날씨 때문에 실내로 정해 둔 자동 장소(saved)를 그대로 둠
export const autoPlace = (date, settings, verdict, saved) =>
  (!verdict && saved?.by === 'auto' && saved.bad ? saved : recommendPlace(date, settings, verdict));

// 그 주 계획. picks = 가족이 고른 장소 {날짜: 장소} — 날씨보다 먼저. saved = 전에 저장한 days
export function planWeek({ weekStart, settings = {}, verdicts = {}, picks = {}, saved = {} }) {
  const out = {};
  for (const d of trainDays(weekStart, settings)) {
    const auto = autoPlace(d, settings, verdicts[d] ?? null, saved[d]);
    const v = verdicts[d];
    out[d] = picks[d]
      ? { place: picks[d], alt: auto.alt, by: 'family', bad: OUTDOOR.includes(picks[d]) && v?.bad ? v.reasons : null }
      : auto;
  }
  return out;
}

// 그날 다시 본 날씨가 계획과 다르면 알림. 날씨를 모르면 null.
export function dayChange(planned, verdict) {
  if (!planned || !verdict) return null;
  if (OUTDOOR.includes(planned.place) && verdict.bad) return { kind: 'worse', to: planned.alt ?? 'home', reasons: verdict.reasons };
  if (planned.want && !OUTDOOR.includes(planned.place) && !verdict.bad) return { kind: 'better', to: planned.want, reasons: [] };
  return null;
}

// 이번 주 한눈에 — 엄마 화면(ui/screens/family.js)용 모음. 월요일 시작.

// date 가 든 주. 빙상 합계는 일지 합과 설정에 적은 값 중 큰 쪽(load.js weeklyLoad 와 같은 규칙)
export function weekView({ date, today, sessions = [], days = {}, settings = {} }) {
  const start = weekStartOf(date);
  const list = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const done = sessions.filter(s => s.date === d);
    return {
      date: d,
      groundMin: Math.round(done.reduce((t, s) => t + (s.activeSec ?? 0), 0) / 60),
      iceMin: days[d]?.iceMin ?? 0,
      note: days[d]?.note ?? '',
      stamp: done.some(s => s.stamp),
      future: d > today,
    };
  });
  const sum = k => list.reduce((t, d) => t + d[k], 0);
  const typed = Math.round((typedIce(settings, start) ?? 0) * 60);
  const groundMin = sum('groundMin'), iceMin = Math.max(sum('iceMin'), typed);
  return { start, end: addDays(start, 6), days: list, groundMin, iceMin, totalMin: groundMin + iceMin };
}
