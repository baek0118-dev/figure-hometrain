// 스티커 판 — 설계 2026-12-28: 세션의 sticker(0~3) 칸을 이번 주(월~일) 것만 늘어놓은 것. 따로 저장하지 않는다.
import { weekStartOf } from './load.js';

export const STICKER_CELLS = 7;
export const hasSticker = s => Number.isInteger(s?.sticker) && s.sticker >= 0 && s.sticker <= 3;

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
