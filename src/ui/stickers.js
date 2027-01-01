// 아이가 고르는 그림 — 스티커 판과 도장 자리(달력·한 주·축하 줄)가 같이 쓴다. 번호가 저장되니 순서를 바꾸지 않는다.
import { stampPick } from '../domain/sticker.js';
import { icon } from './icons.js';

const sticker = body => `<svg viewBox="0 0 48 48" class="w-full h-full" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#8fa9b8" stroke-width="2"/>${body}</svg>`;
export const STICKERS = [
  ['별', sticker('<path d="M24 9l4.4 9.4 10.1 1.3-7.4 7 1.9 10.1-9-5-9 5 1.9-10.1-7.4-7 10.1-1.3z" fill="#f5b301"/>')],
  ['스케이트', sticker('<path d="M15 11h10v11l11 4v7H15z" fill="#7a4fd0"/><path d="M19 33v5M31 33v5M12 38h25q3 0 3-4" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round"/>')],
  ['눈송이', sticker('<path d="M24 9v30M11 16.5l26 15M11 31.5l26-15M20 11l4 4 4-4M20 37l4-4 4 4" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round"/>')],
  ['하트', sticker('<path d="M24 37C13 29 10 24 10 19a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z" fill="#e8508a"/>')],
  ['왕관', sticker('<path d="M11 18l7 6 6-12 6 12 7-6-3 17H14z" fill="#f5b301"/><path d="M14 39h20" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['달', sticker('<path d="M28 10a14 14 0 1 0 10 22 12 12 0 0 1-10-22z" fill="#34495a"/>')],
  ['산', sticker('<path d="M8 36l12-22 6 10 4-5 10 17z" fill="#1688c9"/><path d="M20 14l-5 9 4-2 3 3 3-3z" fill="#a9d8f0"/>')],
  ['음표', sticker('<path d="M19 33V14l17-4v19" fill="none" stroke="#7a4fd0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="15" cy="34" rx="5" ry="4" fill="#7a4fd0"/><ellipse cx="32" cy="30" rx="5" ry="4" fill="#7a4fd0"/>')],
  ['꽃', sticker('<g fill="#e8508a"><circle cx="24" cy="14" r="6"/><circle cx="33.5" cy="21" r="6"/><circle cx="30" cy="32" r="6"/><circle cx="18" cy="32" r="6"/><circle cx="14.5" cy="21" r="6"/></g><circle cx="24" cy="24" r="5" fill="#f5b301"/>')],
  ['회전', sticker('<path d="M24 24a3 3 0 0 1 5 3c-1 5-11 5-11-3 0-10 17-11 18 1 1 14-23 19-26 2C8 15 20 7 33 12" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['나무', sticker('<path d="M24 8l9 12h-4l8 11H11l8-11h-4z" fill="#2e8b66"/><path d="M24 31v8" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['장갑', sticker('<path d="M17 33V18a8 8 0 0 1 16 0v5c2-4 7-3 6 1l-6 9z" fill="#d9483b"/><path d="M17 38h16" fill="none" stroke="#34495a" stroke-width="5" stroke-linecap="round"/>')],
];

// 그날 도장 그림: 고른 것이 없으면 메달
export function stampMark(sessions, date) {
  const v = stampPick(sessions, date);
  return v == null ? icon('medal') : `<span class="inline-block w-[1.2em] h-[1.2em] shrink-0" role="img" aria-label="${STICKERS[v][0]} 도장">${STICKERS[v][1]}</span>`;
}
