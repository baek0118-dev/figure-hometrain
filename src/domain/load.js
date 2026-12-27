// 운동량 안전 — 훈련 내용 검토(docs/specs/2026-10-12-training-content-review.md §115~118), 화면 2차 3단계.
// ① 점프 착지 상한: 처음 4주 45회 → 그 뒤 한 주에 10% 이하로 늘려 60회. 키 크는 시기엔 40회.
// ② 이번 주 빙상 + 앱 운동 합계가 주 10시간(나이만큼)을 넘으면 안내.

import { addDays, daysBetween, weekday } from './dates.js';
import { LEVEL2_FROM } from '../data/level2.js';

export const CONTACT_MAX = 60;
export const CONTACT_START = 45;
export const CONTACT_GROWTH = 40;   // 설정 "요즘 키가 빨리 커요"
const START_WEEKS = 4;
const WEEKLY_GROWTH = 1.1;
const RESTART_GAP_DAYS = 28;        // 이만큼 쉬었다 오면 처음 4주부터 다시
export const WEEKLY_HOURS_LIMIT = 10;

// 지금 이어지는 기간의 시작일: 마지막으로 28일 넘게 비었던 뒤의 첫 기록 (없으면 오늘)
function streakStart(history, date) {
  const days = [...new Set(history.map(s => s.date).filter(d => d && d <= date))].sort();
  let start = date;
  let next = date;
  for (let i = days.length - 1; i >= 0; i--) {
    if (daysBetween(days[i], next) >= RESTART_GAP_DAYS) break;
    start = next = days[i];
  }
  return start;
}

export function contactLimitFor({ history = [], date, settings = {} }) {
  // 2급 시작일부터는 처음 4주 45회를 다시 센다
  let start = streakStart(history, date);
  if (date >= LEVEL2_FROM && start < LEVEL2_FROM) start = LEVEL2_FROM;
  const weeks = Math.floor(daysBetween(start, date) / 7);
  let limit = CONTACT_START;
  for (let w = START_WEEKS; w <= weeks && limit < CONTACT_MAX; w++) limit = Math.min(CONTACT_MAX, Math.floor(limit * WEEKLY_GROWTH));
  return settings.growthSpurt ? Math.min(limit, CONTACT_GROWTH) : limit;
}

// 월요일 시작
export const weekStartOf = date => addDays(date, -((weekday(date) + 6) % 7));

// 운동한 시간(activeSec, 평가 화면의 '오늘 N분 운동했어요'와 같은 값) — 일시정지·영상 보기 시간은 빼려고 시작~끝 시각은 안 씀
const sessionHours = s => (s.activeSec ?? 0) / 3600;
const round1 = n => Math.round(n * 10) / 10;

// 엄마가 설정에서 적은 그 주 빙상 시간. 주마다 따로 남긴다 { 'iceWeek-월요일': 시간 } — 한 칸이면 새 주를 적을 때 지난주 누적이 사라지고,
// 표 하나로 묶으면 두 기기가 다른 주를 적었을 때 한쪽을 잃는다. settings.iceWeek({ weekStart, hours })는 2026-12 판이 남긴 한 주.
export const ICE_WEEK = /^iceWeek-(\d{4}-\d{2}-\d{2})$/;
export const typeIce = (weekStart, hours) => ({ [`iceWeek-${weekStart}`]: hours });
// 적은 시간이 있는 주(월요일) 모두
export const iceWeeks = s => [...new Set([s.iceWeek?.weekStart, ...Object.keys(s).map(k => k.match(ICE_WEEK)?.[1])].filter(Boolean))];
export function typedIce(settings, weekStart) {
  const h = settings[`iceWeek-${weekStart}`] ?? (settings.iceWeek?.weekStart === weekStart ? settings.iceWeek.hours : null);
  return Number.isFinite(h) ? h : null;
}

// days = 하루 기록 { [날짜]: { iceMin } } (일지에서). 둘 다 있으면 큰 쪽 — 무리 안내가 늦지 않게.
export function weeklyLoad({ date, sessions = [], settings = {}, days = {} }) {
  const start = weekStartOf(date);
  const typed = typedIce(settings, start), iceSet = typed != null;
  const iceFromDays = round1(Object.entries(days).reduce((t, [d, v]) => (d >= start && d <= date ? t + (v.iceMin ?? 0) : t), 0) / 60);
  const iceEntered = iceSet || iceFromDays > 0;
  const iceHours = Math.max(typed ?? 0, iceFromDays);
  const appHours = round1(sessions.filter(s => s.date >= start && s.date <= date).reduce((t, s) => t + sessionHours(s), 0));
  const totalHours = round1(iceHours + appHours);
  return { weekStart: start, iceEntered, iceHours, iceFromDays, appHours, totalHours, limit: WEEKLY_HOURS_LIMIT, over: totalHours > WEEKLY_HOURS_LIMIT };
}

export const loadMessage = ({ totalHours, limit }) =>
  `이번 주는 빙상이랑 합쳐서 벌써 ${totalHours}시간! ${limit}시간을 넘었으니 오늘은 가볍게 하거나 쉬어도 좋아.`;
