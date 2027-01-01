// 스티커 판 — 설계 2026-12-28: 세션의 sticker(0~20) 칸을 이번 주(월~일) 것만 늘어놓은 것. 따로 저장하지 않는다.
import { weekStartOf } from './load.js';
import { addDays, daysBetween, weekday } from './dates.js';

export const STICKER_CELLS = 7;
const STICKER_COUNT = 21; // ui/stickers.js 의 그림 수 — 시험이 맞춰 본다
const HEART = 3;
const OTHERS = Array.from({ length: STICKER_COUNT }, (_, i) => i).filter(i => i !== HEART);
export const hasSticker = s => Number.isInteger(s?.sticker) && s.sticker >= 0 && s.sticker < STICKER_COUNT;

// 하트는 매주(2027-01-01 아이 요청), 나머지 20개는 5개씩 4주에 한 바퀴. 기준 월요일 주가 첫 5개
export function weekStickers(date) {
  const w = daysBetween('2026-12-28', weekStartOf(date)) / 7;
  const at = (((w % 4) + 4) % 4) * 5;
  return [HEART, ...OTHERS.slice(at, at + 5)];
}
// 고르기 목록: 그 주 그림 + 이미 고른 그림
export function stickerChoices(date, picked) {
  const week = weekStickers(date);
  return picked == null || week.includes(picked) ? week : [...week, picked];
}

export function stickerBoard(sessions, date) {
  const week = weekStartOf(date);
  const stuck = sessions.filter(s => hasSticker(s) && weekStartOf(s.date) === week)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0) || a.id.localeCompare(b.id))
    .map(s => s.sticker);
  const size = STICKER_CELLS * (Math.floor(stuck.length / STICKER_CELLS) + 1); // 빈 칸이 늘 하나는 남게
  return { cells: Array.from({ length: size }, (_, i) => stuck[i] ?? null), next: stuck.length };
}

// 그날 도장으로 찍을 세션 — 고른 그림이 있는 마지막 운동, 없으면 그날 마지막 운동
const byStart = (a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0) || a.id.localeCompare(b.id);
export function stampSession(sessions, date) {
  const mine = sessions.filter(s => s.date === date).sort(byStart);
  return mine.filter(hasSticker).at(-1) ?? mine.at(-1) ?? null;
}
export function stampPick(sessions, date) {
  const s = stampSession(sessions, date);
  return hasSticker(s) ? s.sticker : null;
}

// 첫 화면 7칸(월~일). date 는 오늘
export function weekStamps(sessions, date) {
  const monday = weekStartOf(date);
  return Array.from({ length: STICKER_CELLS }, (_, i) => {
    const day = addDays(monday, i);
    const done = sessions.some(s => s.date === day && s.results?.some(r => r.setsDone > 0));
    const state = done ? 'done' : weekday(day) === 4 ? 'rest' : day === date ? 'today' : 'empty';
    return { date: day, state, sticker: done ? stampPick(sessions, day) : null };
  });
}
