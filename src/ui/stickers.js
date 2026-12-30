// 아이가 고르는 그림 — 스티커 판과 도장 자리(달력·한 주·축하 줄)가 같이 쓴다. 번호가 저장되니 순서를 바꾸지 않는다.
import { stampPick } from '../domain/sticker.js';
import { icon } from './icons.js';

const sticker = body => `<svg viewBox="0 0 48 48" class="w-full h-full" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#8fa9b8" stroke-width="2"/>${body}</svg>`;
export const STICKERS = [
  ['별', sticker('<path d="M24 9l4.4 9.4 10.1 1.3-7.4 7 1.9 10.1-9-5-9 5 1.9-10.1-7.4-7 10.1-1.3z" fill="#f5b301"/>')],
  ['스케이트', sticker('<path d="M15 11h10v11l11 4v7H15z" fill="#7a4fd0"/><path d="M19 33v5M31 33v5M12 38h25q3 0 3-4" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round"/>')],
  ['눈송이', sticker('<path d="M24 9v30M11 16.5l26 15M11 31.5l26-15M20 11l4 4 4-4M20 37l4-4 4 4" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round"/>')],
  ['하트', sticker('<path d="M24 37C13 29 10 24 10 19a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z" fill="#e8508a"/>')],
];

// 그날 도장 그림: 고른 것이 없으면 메달
export function stampMark(sessions, date) {
  const v = stampPick(sessions, date);
  return v == null ? icon('medal') : `<span class="inline-block w-[1.2em] h-[1.2em] shrink-0" role="img" aria-label="${STICKERS[v][0]} 도장">${STICKERS[v][1]}</span>`;
}
