// 한 달 동안 달라진 점 — 최근 28일(오늘 포함)과 그 앞 28일의 운동한 날·운동 시간(분).
import { addDays } from './dates.js';
import { weekStartOf } from './load.js';
import { weekView } from './week.js';

export function monthChange(sessions, today) {
  const window = end => {
    const start = addDays(end, -27);
    const ss = sessions.filter(s => s.date >= start && s.date <= end);
    const dates = new Set(ss.map(s => s.date));
    // 분은 시간 마일리지와 같은 계산(날마다 반올림)
    const minutes = [...new Set([...dates].map(weekStartOf))].flatMap(d => weekView({ date: d, today, sessions: ss }).days)
      .reduce((t, d) => t + d.groundMin, 0);
    return { days: dates.size, minutes };
  };
  return { now: window(today), before: window(addDays(today, -28)) };
}
