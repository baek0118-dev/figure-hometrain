// 이번 주 한눈에 — 엄마 화면(ui/screens/family.js)용 모음. 월요일 시작.
import { addDays } from './dates.js';
import { weekStartOf } from './load.js';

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
  const typed = settings.iceWeek?.weekStart === start ? Math.round((settings.iceWeek.hours ?? 0) * 60) : 0;
  const groundMin = sum('groundMin'), iceMin = Math.max(sum('iceMin'), typed);
  return { start, end: addDays(start, 6), days: list, groundMin, iceMin, totalMin: groundMin + iceMin };
}
