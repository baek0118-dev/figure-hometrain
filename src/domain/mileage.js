// 시간 마일리지 — 설계 2026-12-27-daily-log-design §5.1, 계획 docs/plans/2026-12-27-time-mileage-plan.md
// 시간은 기록에서 다시 계산(저장 안 함). 쿠폰(coupons.js)은 '쓸 수 있는 점수'만 줄이고 여기 숫자는 그대로 둔다.
import { addDays } from './dates.js';
import { weekStartOf, iceWeeks } from './load.js';
import { weekView } from './week.js';

export const GROUND_POINT_CAP = 60; // 지상훈련은 하루 60분까지만 점수(무리 막기), 빙상은 전부

export function mileage({ today, sessions = [], days = {}, settings = {}, weeks = 12 }) {
  const past = d => d <= today;
  const ss = sessions.filter(s => past(s.date));
  const ds = Object.fromEntries(Object.entries(days).filter(([d]) => past(d)));
  const view = date => weekView({ date, today, sessions: ss, days: ds, settings });
  const week = view(today);
  const recent = Array.from({ length: weeks }, (_, i) => view(addDays(week.start, -7 * (weeks - 1 - i))));
  const first = [...ss.map(s => s.date), ...Object.keys(ds), ...iceWeeks(settings)].filter(past).sort()[0] ?? today;
  let totalMin = 0, points = 0;
  for (let d = weekStartOf(first); d <= week.start; d = addDays(d, 7)) {
    const w = d === week.start ? week : view(d);
    totalMin += w.totalMin;
    points += w.iceMin + w.days.reduce((t, x) => t + Math.min(x.groundMin, GROUND_POINT_CAP), 0);
  }
  return { week, recent, totalMin, points };
}
